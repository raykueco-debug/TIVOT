/* 無數紫炎彈（葉節點，12-29 A.L. 暴走安雅 A：「奮力拍動翅膀 射出無數炎彈 炎彈用程式就好」「要往 viewer 方向扇」）
   flameBarrage({ top, front, wings, n, ms, fly })：從兩片翅膀（wings＝#top 座標的發射點）往鏡頭噴，n 顆在 ms 內射完、每顆飛 fly 毫秒。回傳 stop()。
   · 透視：越近越快越大（1/z），往四面八方飛出演出窗外；畫布在 #top 裡，不蓋數字盤。
   · 彈體先烘成圖（硬邊平塗：紫黑底、洋紅邊、白熱芯，跟她的炎翼同一組顏色），發射時只貼圖。 */
const N=6, CW=480, CH=160, rnd=(a,b)=>a+Math.random()*(b-a); let art=null;
export function warmFlameBarrage(){ if(art) return art;
  const seed=k=>{ const v=Math.sin(k*127.1+11.7)*43758.5453; return v-Math.floor(v); };
  art=Array.from({length:N},(_,n)=>{ const c=document.createElement('canvas'); c.width=CW; c.height=CH; const g=c.getContext('2d'); g.translate(CW-70,CH/2); g.lineJoin='miter';   // 頭在右（x=0）、火尾往左拖
    /* 一層火：尖頭＋上下緣一路往後撕開的火舌，每層共用同一組鋸齒 ⇒ 內外層的火舌對得起來 */
    const fire=(h,nose,len,col)=>{ g.beginPath(); g.moveTo(nose,0); g.quadraticCurveTo(nose*0.55,-h,-h*0.5,-h);
      const side=(sg,ks)=>{ const K=4, o=[]; for(let t=1;t<=K;t++){ const u=t/K, x=-len*u*0.86, y=sg*h*(1-u)*0.62, tx=x-len*(0.10+0.12*seed(n*17+t*3+ks)), ty=sg*h*((1-u)*0.95+0.22+0.3*seed(n*23+t*7+ks)); o.push([tx,ty,x,y]); } return o; };
      const U=side(-1,1), D=side(1,50); for(const [tx,ty,x,y] of U){ g.quadraticCurveTo(x+len*0.10,ty*0.9,tx,ty); g.quadraticCurveTo(x-len*0.02,y*1.15,x,y); }
      g.lineTo(-len,(seed(n*5)-0.5)*h*0.5); D.reverse().forEach(([tx,ty,x,y],k)=>{ if(k) g.quadraticCurveTo(x+len*0.02,y*1.15,x,y); else g.lineTo(x,y); g.lineTo(tx,ty); });
      g.quadraticCurveTo(-h*1.3,h*1.02,-h*0.5,h); g.quadraticCurveTo(nose*0.55,h,nose,0); g.closePath(); g.fillStyle=col; g.fill(); };
    fire(50,62,390,'#b026ff'); fire(42,54,345,'#24075c'); fire(32,46,280,'#8a1cf5'); fire(21,38,205,'#f07bff'); fire(12,30,130,'#ffffff');
    return c; });
  return art; }
export function flameBarrage({ top, front, wings, n=260, ms=560, fly=420 }){
  const A=warmFlameBarrage(), W=top.clientWidth, H=top.clientHeight, d=Math.min(1.5, window.devicePixelRatio||1), c=document.createElement('canvas');
  c.className='ground-burst'; c.width=W*d; c.height=H*d; front.after(c); const g=c.getContext('2d'), CX=W/2;
  /* 每片翅膀各有一個放射中心：從中心附近出發、照同一個角度往外衝 ⇒ 像迎面噴來，彼此不交叉 */
  const mean=(a,i)=>a.reduce((t,p)=>t+p[i],0)/a.length, WG=[wings.filter(p=>p[0]<CX), wings.filter(p=>p[0]>=CX)].filter(a=>a.length).map(a=>[mean(a,0),mean(a,1)]);
  const S=Array.from({length:n},(_,k)=>{ const p=WG[k%WG.length], a=rnd(0,6.283), r=W*0.17*Math.sqrt(Math.random()), R=rnd(0.75,1.3)*W, ca=Math.cos(a), sa=Math.sin(a);
    return { i:k%N, t0:Math.pow(Math.random(),1.35)*ms, an:a, x0:p[0]+ca*r, y0:p[1]+sa*r*0.7, x1:p[0]+ca*R, y1:p[1]+sa*R, s:W*rnd(0.012,0.024), f:fly*rnd(0.8,1.2) }; });
  let dead=false, raf=0; const t0=performance.now(), stop=()=>{ dead=true; cancelAnimationFrame(raf); c.remove(); };
  const Z=0.9, near=q=>1/(1-Z*q), E=near(1)-1;   // near＝近大遠小的倍率（1→10）
  const tick=()=>{ if(dead) return; const T=performance.now()-t0; if(T>ms+fly*1.2+40) return stop(); raf=requestAnimationFrame(tick);
    g.setTransform(1,0,0,1,0,0); g.clearRect(0,0,c.width,c.height); const L=[];
    for(const b of S){ const q=(T-b.t0)/b.f; if(q>0&&q<1) L.push([q,b]); } L.sort((a,b)=>a[0]-b[0]);   // 遠的先畫
    for(const [q,b] of L){ const k=near(q), e=(k-1)/E, x=b.x0+(b.x1-b.x0)*e, y=b.y0+(b.y1-b.y0)*e, s=b.s*Math.min(k,8)*Math.min(1,q*6+0.3), l=s*(1.5+2.6*q);
      if(x<-s*3||x>W+s*3||y<-s*3||y>H+s*3) continue;
      g.setTransform(d,0,0,d,x*d,y*d); g.rotate(b.an); g.drawImage(A[b.i], -l*0.85, -s/2, l, s); }
    g.globalAlpha=1; };
  tick(); return stop; }
