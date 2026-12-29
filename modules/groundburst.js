/* 地面爆炸衝擊波（葉節點，12-29 A.L. 暴走安雅 D：「以安雅為中心地面捲起衝擊波」「像中心爆炸的動畫效果」
   「捲起的碎石是以安雅為中心球體上捲 像動畫中核爆的效果 或龍破斬」）
   素材都是 GPT 照她的紫黑火燄畫的（tools/anim/deliver_groundburst.py）：爆炸連圖 8 格、碎石 12 塊、塵火雲 6 團、能量圓頂。
   groundBurst({ top, back, front, x, y, size, storm })：back＝插在誰前面、front＝插在誰後面；x,y＝爆心（#top 座標）。回傳 stop()。
   · 沒寫 storm＝只有一圈爆炸（後半圈在角色背後、前半圈在前面）。
   · storm:{ hold, burst }（毫秒）＝爆炸之後半球圓頂從她腳下撐開、慢慢脹大；碎石從球底的地面被掀起來，貼著球面往上捲過頂（前半面在她前面、後半面在背後）。
     hold 到了再花 burst 猛脹到衝出畫面，碎石跟著往鏡頭飛、蓋過整個 #app。那一層掛在 #app，不吃點擊。 */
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
  const mk=(w,h,cls)=>{ const c=document.createElement('canvas'); c.className='ground-burst'+(cls||''); c.width=w*d; c.height=h*d; return c; }, cs=[mk(W,H), mk(W,H)];
  back.before(cs[0]); front.after(cs[1]);
  const S=Array.from({length:storm?0:16},()=>({ i:ri(12), a:rnd(0,6.283), v:rnd(0.25,0.75), up:rnd(0.12,0.42), s:rnd(0.03,0.08), q:rnd(0,6) }));
  const app=storm && document.getElementById('app'); let AW=W, AH=H, OX=0, OY=0, R=[], G=[];   // 前景那一層用 #app 座標，(OX,OY)＝敵窗左上角在裡面的位置
  if(app){ AW=app.clientWidth; AH=app.clientHeight; const a=app.getBoundingClientRect(), b=top.getBoundingClientRect(), z=a.width/(app.offsetWidth||a.width)||1; OX=(b.left-a.left)/z+top.clientLeft; OY=(b.top-a.top)/z+top.clientTop;
    const o=mk(AW,AH,' gb-over'); app.appendChild(o); cs.push(o);
    R=Array.from({length:storm.rocks||520},(_,n)=>{ const first=n<(storm.rocks||520)*0.3; return { i:ri(12), t0:first ? rnd(0,160) : rnd(160,storm.hold-250), life:rnd(1000,1650), a:rnd(0,6.283), w:rnd(0.7,1.9), r:Math.random()<0.35 ? rnd(0.95,1.12) : rnd(0.5,0.92), s:Math.random()<0.16 ? rnd(0.15,0.27) : rnd(0.035,0.12), q:rnd(0,6.28), sp:rnd(-4,4) }; });
    for(let n=0;n<(storm.rocks||520)*0.4;n++) R.push({ i:ri(12), t0:storm.hold-rnd(40,200), life:storm.burst+220, a:rnd(0,6.283), w:rnd(-0.2,0.2), r:rnd(0.75,1.2), f:rnd(-0.95,1.35), s:rnd(0.08,0.2), q:rnd(0,6.28), sp:rnd(-4,4) });   // 最後猛脹：整顆球面往四面八方炸開（f＝固定仰角，往下的會飛過數字盤）   // 碎石：r＝離球面多遠、w＝往上捲的同時繞著球轉
    G=Array.from({length:22},(_,n)=>({ i:[0,3,0][ri(3)], a:(n+rnd(-0.3,0.3))/22*6.283, s:rnd(0.15,0.26), q:rnd(-0.1,0.1), k:rnd(0,6) })); }   // 球底一圈翻滾的塵火
  const LIFE=storm ? storm.hold+storm.burst : RING, gs=cs.map(c=>c.getContext('2d'));
  let dead=false, raf=0; const t0=performance.now();
  const stop=()=>{ dead=true; cancelAnimationFrame(raf); cs.forEach(c=>c.remove()); };
  const put=(g,m,cell,i,cols,px,py,s,rot)=>{ if(!m.naturalWidth || s<=0) return; g.save(); g.translate(px,py); g.rotate(rot); g.drawImage(m,(i%cols)*cell,((i/cols)|0)*cell,cell,cell,-s/2,-s/2,s,s); g.restore(); };
  const tick=()=>{ if(dead) return; const T=performance.now()-t0; if(T>=LIFE) return stop(); raf=requestAnimationFrame(tick);
    gs.forEach((g,n)=>{ g.setTransform(d,0,0,d,0,0); g.clearRect(0,0,n===2?AW:W,n===2?AH:H); });
    if(app){ const [B,,O]=gs, bq=cl((T-storm.hold)/storm.burst), RAD=W*(0.06+0.44*eo(T/520)+0.20*cl(T/storm.hold)+2.1*Math.pow(bq,1.7)), fade=1-Math.pow(cl((bq-0.35)/0.65),1.5), CAM=W*3.4;   // RAD＝球半徑：先撐開、慢慢脹、最後猛脹
      /* 球面上的一點（a＝經度、f＝仰角）→ 敵窗座標；k＝近大遠小 */
      const pt=(a,f,r)=>{ const c=Math.cos(f)*r, Z=Math.sin(a)*c, k=CAM/Math.max(CAM*0.22,CAM-Z); return { x:x+Math.cos(a)*c*k, y:y-Math.sin(f)*r*1.08*k+Z*0.17, z:Z, k }; };
      /* 圓頂：最外殼固定，裡面三層火殼輪流從 0.62 長到 1、左右鏡射錯開 ⇒ 火一直往外湧，不是一張圖在放大 */
      const shell=(g,ox,oy,k,al,flip)=>{ const m=im.dome; if(!m.naturalWidth||al<=0.01) return; const w=RAD*k*2*m.naturalWidth/DOME.w, h=w*m.naturalHeight/m.naturalWidth; g.save(); g.globalAlpha=al*fade; g.translate(ox+x,oy+y); if(flip) g.scale(-1,1); g.drawImage(m,-w*DOME.cx,-h*DOME.cy,w,h); g.restore(); };
      const dome=(g,ox,oy,al,inner)=>{ if(inner) for(let n=0;n<3;n++){ const u=T/780+n/3, q=u%1; shell(g,ox,oy, 0.62+0.38*q, al*Math.sin(Math.PI*q)*0.75, (Math.floor(u)+n)%2); } shell(g,ox,oy, 1+0.012*Math.sin(T/60), al, 0); };
      const items=[]; for(const p of G){ const c=pt(p.a+T/2600,0.03,RAD*1.04), s=W*p.s*c.k*(0.35+0.65*eo(T/500))*(1+1.6*bq); items.push([c, im.cloud,CL,p.i,3,s,p.q,fade*(1-cl(bq*2.5)), -s*0.12]); }
      for(const p of R){ const q=(T-p.t0)/p.life; if(q<=0||q>=1) continue; const an=p.a+p.w*q, f=p.f!=null ? p.f : -0.05+1.3*Math.pow(q,1.15), c=pt(an,f,RAD*p.r*(1+0.55*Math.pow(cl((q-0.6)/0.4),2))), face=1-cl((Math.sin(an)-0.62)/0.2)*(1-bq);   // 到肩高以上就離開球面往外甩，不擠在球頂；face＝正前方那一片讓開，不擋她
        if(face<=0) continue; items.push([c, im.rock,RK,p.i,4, W*p.s*c.k*Math.min(1,q*9)*(1+3.2*bq), p.q+p.sp*q, (q>0.85 ? (1-q)/0.15 : 1)*face, 0]); }   // 從球底掀起來 → 貼著球面往上 → 捲過頂
      items.sort((a,b)=>a[0].z-b[0].z);
      const go=(front)=>{ for(const [c,m,cell,i,n,s,rot,al,dy] of items) if((c.z>=0)===front){ const g=front?O:B; g.globalAlpha=al; put(g,m,cell,i,n, c.x+(front?OX:0), c.y+dy+(front?OY:0), s, rot); } };
      dome(B,0,0,1,true); go(false); dome(O,OX,OY,0.8,false); go(true); O.globalAlpha=1;
      const fl=1-T/150; if(fl>0){ B.globalAlpha=fl; B.fillStyle='#f4e2ff'; B.fillRect(0,0,W,H); B.globalAlpha=1; } }   // 起爆那一下背後全白
    if(T<RING){ let e=T, n=0; while(e>=SEQ[n][1]) e-=SEQ[n++][1]; const [f,ms,a,b]=SEQ[n], k=(a+(b-a)*(e/ms))*W*size/RW;
      if(im.ring.naturalWidth){ const up=CY*k, dn=(CH-CY)*k, l=x-CX*k, w=CW*k; gs[0].drawImage(im.ring, f*CW,0,CW,CY, l,y-up,w,up); gs[1].drawImage(im.ring, f*CW,CY,CW,CH-CY, l,y,w,dn); }
      const q=cl(T/RING/0.85); if(q<1) for(const p of S){ const r=W*size*p.v*eo(q); put(gs[Math.sin(p.a)<0?0:1],im.rock,RK,p.i,4, x+Math.cos(p.a)*r, y+Math.sin(p.a)*r*0.25-W*size*p.up*4*q*(1-q), W*p.s*size, p.q+q*6); } }
  };
  tick(); return stop;
}
