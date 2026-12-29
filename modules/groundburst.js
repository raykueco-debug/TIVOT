/* 地面爆炸衝擊波（葉節點，12-29 A.L. 暴走安雅 D：「以安雅為中心地面捲起衝擊波」「像中心爆炸的動畫效果」
   「捲起的碎石是以安雅為中心球體上捲 像動畫中核爆的效果 或龍破斬」）
   素材都是 GPT 照她的紫黑火燄畫的（tools/anim/deliver_groundburst.py）：爆炸連圖 8 格、碎石 12 塊、塵火雲 6 團、能量圓頂。
   groundBurst({ top, back, front, x, y, size, storm })：back＝插在誰前面、front＝插在誰後面；x,y＝爆心（#top 座標）。回傳 stop()。
   · 沒寫 storm＝只有一圈爆炸（後半圈在角色背後、前半圈在前面）。
   · storm:{ ms }＝核爆式半球爆發：圓頂從她腳下一口氣炸開、只加速不停頓，ms 之內衝出演出窗；碎石從球底被掀起來，貼著球面往上捲、跟著一起炸出去。
     （12-29 A.L.「不要頓 一股作氣炸開 所有演出都不要跨出演出窗」：兩層畫布都在 #top 裡，不蓋數字盤） */
const U=n=>new URL('../resources/enemy/fx/'+n, import.meta.url).href;
const SRC={ ring:U('groundburst_violet.webp'), rock:U('groundburst_rocks.webp?v=de338aa5'), cloud:U('groundburst_clouds.webp?v=df5c2b0d'), dome:U('groundburst_dome.webp?v=0754ba64') }, CW=512, CH=300, CX=256, CY=170, RW=440, RK=256, CL=512;   // RW＝連圖裡火圈的寬；RK／CL＝碎石／雲團一格的邊長
/* [第幾格, 播多久 ms, 開始寬, 結束寬]（寬＝火圈寬，敵窗寬的倍率） */
const SEQ=[[0,45,1.0,1.35],[1,95,0.95,1.35],[2,95,0.5,0.8],[3,170,0.8,1.12],[4,120,1.13,1.32],[5,130,1.33,1.45],[6,150,1.46,1.55],[7,150,1.56,1.62]], RING=SEQ.reduce((s,q)=>s+q[1],0);
const DOME={ w:952, cx:0.498, cy:0.857 };   // 圓頂圖：w＝球直徑佔圖幾 px、cx／cy＝球底中心在圖上的比例（deliver_groundburst.py 印出來的）
const rnd=(a,b)=>a+Math.random()*(b-a), cl=v=>v<0?0:v>1?1:v, eo=v=>1-Math.pow(1-cl(v),3), ri=n=>(Math.random()*n)|0;
const im={};
/* 進戰鬥就先解碼成點陣圖：不然第一次出招那一刻才解，會卡 0.13 秒（12-29 量到） */
export function warmGroundBurst(){ for(const k in SRC) if(!im[k]){ const i=im[k]=new Image(); i.src=SRC[k]; const go=()=>{ if(window.createImageBitmap) createImageBitmap(i).then(b=>{ b.naturalWidth=b.width; b.naturalHeight=b.height; im[k]=b; }).catch(()=>{}); }; if(i.decode) i.decode().then(go).catch(()=>{}); else i.onload=go; } }
export function groundBurst({ top, back, front, x, y, size=1, storm=null }){
  warmGroundBurst(); const W=top.clientWidth, H=top.clientHeight, d=Math.min(storm ? 1.5 : 2, window.devicePixelRatio||1);
  const mk=()=>{ const c=document.createElement('canvas'); c.className='ground-burst'; c.width=W*d; c.height=H*d; return c; }, cs=[mk(), mk()];
  back.before(cs[0]); front.after(cs[1]);
  const S=Array.from({length:storm?0:16},()=>({ i:ri(12), a:rnd(0,6.283), v:rnd(0.25,0.75), up:rnd(0.12,0.42), s:rnd(0.03,0.08), q:rnd(0,6) }));
  let R=[], G=[];
  if(storm){ const N=storm.rocks||520, L=storm.ms;
    R=Array.from({length:N},()=>({ i:ri(12), t0:Math.pow(Math.random(),1.6)*L*0.5, a:rnd(0,6.283), w:rnd(0.5,1.5), f:rnd(0.5,1.5), r:Math.random()<0.4 ? rnd(0.95,1.12) : rnd(0.3,0.95), s:Math.random()<0.16 ? rnd(0.13,0.24) : rnd(0.035,0.11), q:rnd(0,6.28), sp:rnd(-5,5) }));   // 碎石：r＝離球面多遠、f＝最後捲到的仰角、w＝往上捲的同時繞著球轉
    G=Array.from({length:22},(_,n)=>({ i:[0,3,0][ri(3)], a:(n+rnd(-0.3,0.3))/22*6.283, s:rnd(0.15,0.26), q:rnd(-0.1,0.1) })); }   // 球底一圈翻滾的塵火
  const LIFE=storm ? storm.ms : RING, gs=cs.map(c=>c.getContext('2d')), [B,O]=gs;
  let dead=false, raf=0; const t0=performance.now();
  const stop=()=>{ dead=true; cancelAnimationFrame(raf); cs.forEach(c=>c.remove()); };
  const put=(g,m,cell,i,cols,px,py,s,rot)=>{ if(!m.naturalWidth || s<=0) return; g.save(); g.translate(px,py); g.rotate(rot); g.drawImage(m,(i%cols)*cell,((i/cols)|0)*cell,cell,cell,-s/2,-s/2,s,s); g.restore(); };
  const drawStorm=T=>{ const Q=T/storm.ms, RAD=W*(0.1+2.3*Math.pow(Q,1.06)), fade=1-cl((Q-0.62)/0.38), CAM=W*3.4;   // RAD＝球半徑：速度只增不減，一口氣炸到窗外
    /* 球面上的一點（a＝經度、f＝仰角）→ 敵窗座標；k＝近大遠小 */
    const pt=(a,f,r)=>{ const c=Math.cos(f)*r, Z=Math.sin(a)*c, k=CAM/Math.max(CAM*0.4,CAM-Z); return { x:x+Math.cos(a)*c*k, y:y-Math.sin(f)*r*1.08*k+Z*0.17, z:Z, k }; };
    /* 圓頂：最外殼固定，裡面三層火殼輪流從 0.62 長到 1、左右鏡射錯開 ⇒ 火一直往外湧，不是一張圖在放大 */
    const shell=(g,k,al,flip)=>{ const m=im.dome; if(!m.naturalWidth||al<=0.01) return; const w=RAD*k*2*m.naturalWidth/DOME.w, h=w*m.naturalHeight/m.naturalWidth; g.save(); g.globalAlpha=al*fade; g.translate(x,y); if(flip) g.scale(-1,1); g.drawImage(m,-w*DOME.cx,-h*DOME.cy,w,h); g.restore(); };
    for(let n=0;n<3;n++){ const u=T/520+n/3, q=u%1; shell(B, 0.62+0.38*q, Math.sin(Math.PI*q)*0.75, (Math.floor(u)+n)%2); } shell(B,1,1,0);
    const items=[]; for(const p of G){ const c=pt(p.a+T/2600,0.03,RAD*1.04); items.push([c, im.cloud,CL,p.i,3, W*p.s*c.k*(0.4+1.6*Q), p.q, fade, -0.12]); }
    for(const p of R){ const q=(T-p.t0)/(storm.ms-p.t0); if(q<=0) continue; const an=p.a+p.w*q*1.5, c=pt(an,-0.05+p.f*eo(q*1.7),RAD*p.r*(1+0.9*q)), face=1-cl((Math.sin(an)-0.62)/0.2);   // 從球底掀起來 → 貼著球面往上捲 → 跟著球一起炸出去；face＝正前方那一片讓開，不擋她；(1+0.9*q)＝碎石比圓頂衝得快（12-29 A.L.「碎石再飛快一點」）
      if(face>0) items.push([c, im.rock,RK,p.i,4, W*p.s*c.k*Math.min(1,q*10)*(1+0.9*Q), p.q+p.sp*1.7*q, face*(1-cl((Q-0.75)/0.25)), 0]); }
    items.sort((a,b)=>a[0].z-b[0].z);
    const go=front=>{ const g=front?O:B; for(const [c,m,cell,i,n,s,rot,al,dy] of items) if((c.z>=0)===front && c.x>-s && c.x<W+s && c.y>-s && c.y<H+s){ g.globalAlpha=al; put(g,m,cell,i,n, c.x, c.y+dy*s, s, rot); } g.globalAlpha=1; };
    go(false); shell(O,1,0.8,0); go(true);
    const fl=1-T/150; if(fl>0){ B.globalAlpha=fl; B.fillStyle='#f4e2ff'; B.fillRect(0,0,W,H); B.globalAlpha=1; } };   // 起爆那一下背後全白
  const tick=()=>{ if(dead) return; const T=performance.now()-t0; if(T>=LIFE) return stop(); raf=requestAnimationFrame(tick);
    gs.forEach(g=>{ g.setTransform(d,0,0,d,0,0); g.clearRect(0,0,W,H); });
    if(storm) drawStorm(T);
    const TR=storm ? T*2 : T; if(TR<RING){ let e=TR, n=0; while(e>=SEQ[n][1]) e-=SEQ[n++][1]; const [f,ms,a,b]=SEQ[n], k=(a+(b-a)*(e/ms))*W*size/RW;
      if(im.ring.naturalWidth){ const up=CY*k, dn=(CH-CY)*k, l=x-CX*k, w=CW*k; gs[0].drawImage(im.ring, f*CW,0,CW,CY, l,y-up,w,up); gs[1].drawImage(im.ring, f*CW,CY,CW,CH-CY, l,y,w,dn); }
      const q=cl(TR/RING/0.85); if(q<1) for(const p of S){ const r=W*size*p.v*eo(q); put(gs[Math.sin(p.a)<0?0:1],im.rock,RK,p.i,4, x+Math.cos(p.a)*r, y+Math.sin(p.a)*r*0.25-W*size*p.up*4*q*(1-q), W*p.s*size, p.q+q*6); } }
  };
  tick(); return stop;
}
