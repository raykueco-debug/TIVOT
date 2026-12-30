/* 血珠飛濺（12-17 米夏左右閃刺擊；A.L.：「血珠飛濺用程式跑 參考mishasting」）—— 照插圖 038_mishasting 的三段：
   ① 刺中：一團不規則的血花潑開（0～190ms）② 血珠往外飛出，立刻被「拖住」幾乎懸空（慢動作）：血珠是**圓的**，衝出去時被拉長、慢下來縮回圓球，在空中一路晃動變形（A.L.「血珠是圓的 在空中改變形狀」），大顆的會從中間縊斷成兩顆③ 慢慢下墜、淡掉。
   唯一的畫法（鐵律 7）；葉節點，不 import 任何東西。畫布自己收（life 到了就移除），不必別人收。
   bloodField(W,H,at,opts) 回傳 draw(ctx,t)：同一組亂數、任何時刻都畫得出來（調樣子時直接畫指定的毫秒）。
   at＝噴出點（敵窗比例）、opts.n 血珠數、opts.life 總長 ms、opts.slow 整段放慢幾倍（慢動作）。 */
export function bloodField(W, H, at, opts){
  const o=opts||{}, LIFE=o.life||680, N=o.n||78, R=Math.random, ox=at[0]*W, oy=at[1]*H, S=Math.min(W,H)*(o.k||1), rnd=(a,b)=>a+R()*(b-a);
  const ang=()=>(-78+(R()<.7 ? rnd(-85,85) : rnd(-180,180)))*Math.PI/180;
  const drops=Array.from({length:N},(_,i)=>{ const big=i<14, r=(big ? rnd(.0125,.0225) : .0026+Math.pow(R(),1.9)*.0105)*S;
    return { a:ang(), r, sp:(.09+Math.pow(R(),1.15)*.78)*S*(big?.82:1), tau:rnd(55,120), dly:rnd(0,40), g:rnd(.10,.26)*S, dk:R(), spin:rnd(-2.2,2.2),
      w2:rnd(.016,.026)*(big?.75:1.15), w3:rnd(.024,.036), p2:R()*7, p3:R()*7, q3:R()*7, m2:rnd(.20,.36), m3:rnd(.06,.15),   // 晃動：兩瓣（拉長↔壓扁）＋三瓣（歪一邊）
      split:big && R()<.45 ? rnd(150,300) : 0, sr:rnd(.45,.7) }; });
  const tongues=Array.from({length:19},()=>({ a:ang(), l:(.06+Math.pow(R(),1.5)*.17)*S, w:rnd(.007,.022)*S, bend:rnd(-.35,.35), bl:rnd(.9,1.9), dk:R() }));   // 潑出去的血舌：粗細不一、末端帶一顆
  const clots=Array.from({length:16},()=>({ a:R()*7, d:Math.pow(R(),.8)*.058*S, r:rnd(.008,.030)*S }));
  const mist=Array.from({length:70},()=>({ a:ang(), d:(.03+Math.pow(R(),1.6)*.30)*S, r:rnd(.0007,.0021)*S }));
  const C=k=>k<.4?'#5b0710':k<.75?'#780914':'#930d19';
  /* 一顆血珠：圓，半徑隨時間晃。ext＝沿飛行方向（x 軸）的拉長量，面積不變（拉長就變細）。 */
  const ball=(x,p,r,s,ext,cx)=>{ const damp=.45+.55*Math.exp(-s/420), a2=p.m2*damp*Math.sin(s*p.w2+p.p2), a3=p.m3*damp*Math.sin(s*p.w3+p.p3), M=r>3?20:12, sx=1+ext, sy=1/sx, pt=[];
    for(let i=0;i<M;i++){ const h=i/M*Math.PI*2, q=r*(1+a2*Math.cos(2*h+p.spin*s/1000)+a3*Math.cos(3*h+p.q3)); pt.push([cx+Math.cos(h)*q*sx, Math.sin(h)*q*sy]); }
    x.beginPath(); for(let i=0;i<M;i++){ const u=pt[i], v=pt[(i+1)%M], mx=(u[0]+v[0])/2, my=(u[1]+v[1])/2; i?x.quadraticCurveTo(u[0],u[1],mx,my):x.moveTo(mx,my); } x.quadraticCurveTo(pt[0][0],pt[0][1],(pt[0][0]+pt[1][0])/2,(pt[0][1]+pt[1][1])/2); x.fill(); };
  const shine=(x,p,r,s,c,sn,cx)=>{ if(r<2) return; const lx=-.34, ly=-.40, ux=cx+(lx*c+ly*sn)*r, uy=(-lx*sn+ly*c)*r, w=1+.35*Math.sin(s*p.w2+p.p2);   // 高光永遠在左上（光源方向不跟著血珠轉）
    x.fillStyle='rgba(255,205,205,.72)'; x.beginPath(); x.ellipse(ux,uy,r*.26*w,r*.15/w,0,0,7); x.fill(); };
  return (x,t)=>{
    const out=Math.min(1,(LIFE-t)/(LIFE*.38));
    if(t<230){ const k=1-Math.pow(1-Math.min(1,t/70),3), f=t<95?1:Math.max(0,1-(t-95)/135), sh=1-.35*(1-f); x.save(); x.translate(ox,oy); x.globalAlpha=f;
      for(const q of tongues){ const l=q.l*k*(1+(1-f)*.25), w=q.w*sh; x.save(); x.rotate(q.a); x.fillStyle=C(q.dk); x.beginPath(); x.moveTo(0,-w); x.quadraticCurveTo(l*.45,-w*.55+q.bend*l*.35, l,q.bend*l*.5-w*.16); x.lineTo(l,q.bend*l*.5+w*.16); x.quadraticCurveTo(l*.45,w*.55+q.bend*l*.35, 0,w); x.fill();
        x.beginPath(); x.arc(l,q.bend*l*.5,w*q.bl*.62,0,7); x.fill(); x.restore(); }
      x.fillStyle='#6d0812'; for(const c of clots){ x.beginPath(); x.ellipse(Math.cos(c.a)*c.d*k,Math.sin(c.a)*c.d*k,c.r*k*sh,c.r*k*sh*.8,c.a,0,7); x.fill(); }
      x.fillStyle='rgba(168,20,34,.75)'; for(const c of clots.slice(0,6)){ x.beginPath(); x.ellipse(Math.cos(c.a)*c.d*k*.6-1,Math.sin(c.a)*c.d*k*.6-2,c.r*k*.42,c.r*k*.22,c.a,0,7); x.fill(); }
      x.fillStyle='#7d0a15'; for(const m of mist){ const d=m.d*k*(1+(1-f)*.4); x.beginPath(); x.arc(Math.cos(m.a)*d,Math.sin(m.a)*d,m.r,0,7); x.fill(); } x.restore(); }
    for(const p of drops){ const s=t-p.dly; if(s<=0) continue; const v=Math.exp(-s/p.tau), sec=s/1000, dist=p.sp*(1-v+sec*.14);   // 衝出去 → 拖住 → 慢慢漂
      const vy=Math.sin(p.a)*p.sp*(v/p.tau*1000+.14)+2*p.g*sec, vx=Math.cos(p.a)*p.sp*(v/p.tau*1000+.14), h=Math.atan2(vy,vx), c=Math.cos(h), sn=Math.sin(h), ext=1.5*v;
      x.globalAlpha=out; x.save(); x.translate(ox+Math.cos(p.a)*dist, oy+Math.sin(p.a)*dist+p.g*sec*sec); x.rotate(h);
      const parts=[[p.r,0]]; let neck=0; if(p.split){ const k=(s-p.split)/170, gap=p.r*(.2+Math.max(0,Math.min(1,k+.55))*2.1+Math.max(0,k-.45)*.8); if(k>-.55){ parts[0]=[p.r*.86,gap*.42]; parts.push([p.r*p.sr,-gap*.7]); neck=Math.max(0,1-Math.max(0,k+.55)); } }   // 縊斷：中間拉出脖子 → 斷成兩顆
      for(const pass of [0,1]){ x.fillStyle=pass?C(p.dk):'#36020a'; const d=pass?-.07:.05;   // 先墊一圈暗邊，再蓋亮面
        x.save(); x.translate((d*c+d*sn)*p.r,(-d*sn+d*c)*p.r); if(neck>.04){ const A=parts[0][1], B=parts[1][1], w=p.r*.55*neck*(pass?.86:1); x.beginPath(); x.moveTo(A,-w*1.3); x.quadraticCurveTo((A+B)/2,-w*.5,B,-w); x.lineTo(B,w); x.quadraticCurveTo((A+B)/2,w*.5,A,w*1.3); x.fill(); }
        for(const [r,cx] of parts) ball(x,p,r*(pass?.88:1),s,ext,cx); x.restore(); }
      for(const [r,cx] of parts) shine(x,p,r,s,c,sn,cx); x.restore(); }
    x.globalAlpha=1; };
}
export function bloodSpray(host, at, opts){
  const LIFE=(opts&&opts.life)||680, W=host.clientWidth, H=host.clientHeight; if(!W || !H) return null;
  const cv=document.createElement('canvas'), d=Math.min(window.devicePixelRatio||1, 2); cv.width=Math.round(W*d); cv.height=Math.round(H*d);
  cv.className='fx'; cv.style.cssText='left:0;top:0;width:100%;height:100%'; host.appendChild(cv);
  const x=cv.getContext('2d'), draw=bloodField(W, H, at, opts), t0=performance.now();
  const tick=now=>{ const t=Math.max(0,now-t0)/((opts&&opts.slow)||1); if(t>=LIFE || !cv.isConnected){ cv.remove(); return; }
    x.setTransform(d,0,0,d,0,0); x.clearRect(0,0,W,H); draw(x,t); requestAnimationFrame(tick); };
  requestAnimationFrame(tick); return cv;
}
