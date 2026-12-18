/* ══ 地下古城空戰背景的畫法（12-16）══ 石柱分層／底部的霧／置中的瀑布，以及逐間調整值的預設。
   遊戲（enemy.setSkyBattle）與編輯頁（tools/uc_sky_edit.html）**用同一份**，調到什麼就是什麼（鐵律 8）。 */

/* 一間的調整值＝config 的預設 ＋ script/uc_sky_tune.js 那一間存的。P＝config 的 undercity.props、R＝rooms 那一間。
   br 底圖亮度｜bs 底圖速度倍率｜cv 底圖的弧度（0＝平移）、far 底圖遠近（1＝原大小，越小越遠、水域越大）｜back／mid／front 三層連續的石柱（後、中、怪的前面）：s 大小（畫面高的比例）、v 速度（×底圖）、b 亮度、g 間距
   near 每隔幾秒掃過的剪影｜fog 底部的霧：k 濃度、h 高度、col green／black */
export function ucTune(P, R, T){
  T=T||{}; const on=R.props ? 1 : 0, M=R.miasma;
  const D={ br:R.dim||1, bs:1, cv:R.curve||0, far:R.far||1,
    back:{ on:0, s:0.46, v:1.8, b:0.42, g:0.55 },
    mid:{ on, s:P.midScale, v:P.midSpeed, b:P.midBright, g:P.midGap },
    front:{ on:0, s:0.5, v:9, b:0.14, g:1.6 },
    near:{ on, s:P.nearScale, b:P.nearBright, e:10, w:P.nearSweep },
    fall:{ s:0.34, v:1, y:0.81, b:0.75 },      // 置中的瀑布（config 那一間寫 fall:1 才有）
    fog:{ on:M ? 1 : 0, k:M ? M.k : 1.5, h:M ? M.h : 0.45, col:'green' } };
  for(const k in D) if(T[k]!=null) D[k]=(typeof D[k]==='object') ? { ...D[k], ...T[k] } : T[k];
  return D;
}

/* ── 有弧度的底圖（12 裂光側室，12-16 Ray：「瀑布在中間不動 水也不捲動 只捲背景」「改成有弧度」）：
   長條貼在一圈岩壁的內側，人在圓心看 —— 正中（瀑布後面）最遠：慢、原大小；越靠左右越近：快、拉寬拉高。
   一直欄一直欄畫（2px 一欄）：畫面 x（−1~1）→ 角度 atan(cv·x)，高度倍率 √(1+cv²x²)，以 EYE（畫面高的比例）為視線高度上下撐開。
   url(i)＝第 i 段的網址，n 段、整條 w 寬，段界同 enemy.stripTile（每段右邊多帶 pad 欄）。 */
const EYE=0.5;
export function curveLayer(url, n, w){
  const im=new Map(), get=i=>{ let m=im.get(i); if(!m){ m=new Image(); m.decoding='async'; m.src=url(i); im.set(i,m); } return m; };
  return (g, W, H, off, bw, cv, dir, far=1)=>{ off*=far; bw*=far;   // 退遠＝整片縮小、頂緣不動，岸線跟著往上、底下露出更多水
    const R=W/2, k=Math.max(0.01,cv), ss=w/bw, at=x=>off+R+R*Math.atan(k*(x/R-1))/k, seg=s=>Math.floor((s*ss)*n/w), used=new Set();
    let s0=at(0);
    for(let x=0;x<W;x+=3){ const s1=at(x+3), q=((s0*ss)%w+w)%w; let i=Math.floor(q*n/w); if(q<Math.floor(i*w/n)) i--;
      const m=get(i); used.add(i);
      if(m.complete && m.naturalWidth){ const u=k*((x+1)/R-1), z=Math.sqrt(1+u*u), sx=q-Math.floor(i*w/n), sw=Math.min((s1-s0)*ss, m.naturalWidth-sx);
        if(sw>0) g.drawImage(m, sx, 0, sw, m.naturalHeight, x, H*EYE*(1-z), 3.5, H*far*z); }   // 一欄 3px（12-18 效能：原 2px）
      s0=s1; }
    used.add(((seg(at(dir<0 ? 0 : W))+(dir<0 ? -1 : 1))%n+n)%n);   // 捲動方向的下一段先載
    for(const i of used) get(i);
    for(const i of [...im.keys()]) if(!used.has(i)) im.delete(i);
  };
}

/* ── 連續的石柱層：三件原色壓暗，隨機間距，往捲動方向走。full＝頂端平切的件（整根撐滿畫面高） */
export function pillarLayer(imgs, full){
  let list=[], tint=[], key='';
  return (g, W, H, DPR, L, v, dt, dir)=>{   // v＝底圖每秒幾像素
    if(!imgs.every(im=>im.complete && im.naturalWidth)) return;
    const k=L.b.toFixed(2)+'|'+L.s+'|'+H;
    if(k!==key){ key=k; list=[]; tint=imgs.map(im=>{ const h=Math.min(im.naturalHeight, Math.ceil((full ? 1.06 : L.s*1.15)*H*DPR)), c=document.createElement('canvas');
      c.height=h; c.width=Math.max(1, Math.round(h*im.naturalWidth/im.naturalHeight)); const x=c.getContext('2d'); x.imageSmoothingQuality='high'; x.drawImage(im,0,0,c.width,h);
      x.globalCompositeOperation='source-atop'; x.fillStyle=`rgba(0,0,0,${1-L.b})`; x.fillRect(0,0,c.width,h); return c; }); }
    const rnd=(a,b)=>a+Math.random()*(b-a);
    for(const m of list) m.x-=v*L.v*dt;
    list=list.filter(m=>m.x+m.w>-10);
    let right=list.length ? Math.max(...list.map(m=>m.x+m.w)) : -1e9;
    while(right<W+50){ const i=(Math.random()*imgs.length)|0, h=full ? H*1.06 : H*L.s*rnd(0.85,1.15), w=h*tint[i].width/tint[i].height;
      const x=list.length ? right+H*L.g*rnd(0.6,1.4) : W*rnd(0,0.4); list.push({ i, x, w, h }); right=x+w; }
    for(const m of list) g.drawImage(tint[m.i], dir<0 ? W-m.x-m.w : m.x, full ? -H*0.03 : H-m.h+H*0.04, m.w, m.h);
  };
}

/* ── 底部的霧（6 瘴氣間的綠瘴氣、8 風穴的黑霧）：飛行地圖 GL_UCFOG_FS 同一套 value noise 三層，在 1/6 解析的小畫布上算再放大＝自然柔邊；
   從畫面底往上 h（畫面高的比例）漸濃，k＝濃度。 */
const FOG_COL={ green:[128,143,82], black:[6,6,9] }, FOG_LAYERS=[{z:0.55,a:0.22,sc:1.0},{z:0.8,a:0.22,sc:0.75},{z:1.1,a:0.24,sc:0.55}];
const fogH=(x,y)=>{ const v=Math.sin(x*127.1+y*311.7)*43758.5453; return v-Math.floor(v); };
function fogN(x,y){ const ix=Math.floor(x), iy=Math.floor(y); let fx=x-ix, fy=y-iy; fx=fx*fx*(3-2*fx); fy=fy*fy*(3-2*fy);
  const a=fogH(ix,iy), b=fogH(ix+1,iy), c=fogH(ix,iy+1), d=fogH(ix+1,iy+1); return (a+(b-a)*fx)+((c+(d-c)*fx)-(a+(b-a)*fx))*fy; }
const fogS=(a,b,x)=>{ const t=Math.min(1,Math.max(0,(x-a)/(b-a))); return t*t*(3-2*t); };
export function fogLayer(){
  let c=null, cx, img;
  return (ctx, W, H, t, offPx, M)=>{
    const R=6, lw=Math.ceil(W/R), lh=Math.ceil(H/R), k=M.k, y0=lh*(1-M.h), C=FOG_COL[M.col]||FOG_COL.green;
    if(!c || c.width!==lw || c.height!==lh){ c=document.createElement('canvas'); c.width=lw; c.height=lh; cx=c.getContext('2d'); img=cx.createImageData(lw,lh); }
    const D=img.data;
    for(let y=0;y<lh;y++){ const vy=y<y0 ? 0 : fogS(0,1,(y-y0)/(lh-y0)), row=y*lw*4;
      for(let x=0;x<lw;x++){ let A=0;
        if(vy>0) for(const L of FOG_LAYERS){ const px=(x*R+offPx*L.z)/(110*L.sc*H/470), py=(y*R)/(70*L.sc*H/470);
          const qx=px+t*0.018, qy=py+t*0.011+L.z*3.7, n=0.55*fogN(qx,qy)+0.30*fogN(qx*2.3+4.1,qy*2.3+4.1)+0.15*fogN(qx*5.1-1.7,qy*5.1-1.7);
          A=A+L.a*fogS(0.30,0.75,n)*vy*(1-A); }
        A=Math.min(1, A*k + 0.10*k*vy*vy); const i=row+x*4; D[i]=C[0]; D[i+1]=C[1]; D[i+2]=C[2]; D[i+3]=A*255; } }
    cx.putImageData(img,0,0); ctx.imageSmoothingEnabled=true; ctx.drawImage(c,0,0,W,H); };
}

/* ── 置中的瀑布（12 裂光側室，Ray：「瀑布要一直置中不捲動 營造出船繞著瀑布轉的感覺」「大一點 在中間 不要貼背景 水給程式跑」
   「不要畫出天花版」「連洞都不用留」）：全部程式畫，從畫面頂直落、立在牆與怪之間。平塗硬邊（§5）：
   水體底色＋三層往下捲的水紋（越亮越快、圓柱狀兩側較暗），兩側飛散的水束、落點的水花與水面的泡沫圈。
   水紋是開場畫一次的直向無縫貼圖，每禎只貼圖，手機不吃力。F：s 寬度（畫面高的比例）、v 流速、y 落點高度、b 亮度（不跟底圖） */
export function fallLayer(){
  const rnd=(a,b)=>a+Math.random()*(b-a), TW=256, TH=1024;
  const tile=(n,col,w0,w1,l0,l1,edge)=>{ const c=document.createElement('canvas'); c.width=TW; c.height=TH; const g=c.getContext('2d'); g.fillStyle=col;
    for(let i=0;i<n;i++){ const w=rnd(w0,w1), l=rnd(l0,l1), y=rnd(0,TH), u=edge ? (Math.random()<0.5 ? rnd(0,0.14) : rnd(0.86,1)) : rnd(0.03,0.97), x=u*TW, k=rnd(-3,3);
      for(const oy of [0,-TH]){ g.beginPath(); g.moveTo(x,y+oy); g.bezierCurveTo(x+w,y+oy+l*0.25,x+w*0.7+k,y+oy+l*0.7,x+k,y+oy+l); g.bezierCurveTo(x-w*0.6+k,y+oy+l*0.65,x-w,y+oy+l*0.3,x,y+oy); g.fill(); } }
    return c; };
  const L=[ [tile(150,'#a3bfd6',2,6,120,420),0.55,0.92], [tile(90,'#6f93b0',1.2,3.6,80,300),0.8,0.94], [tile(230,'#ffffff',1.4,5,60,320),1.15,0.98], [tile(150,'#ffffff',0.8,2.4,24,110,true),1.4,1.14] ];
  const sp=Array.from({length:130},()=>({ t:Math.random(), k:rnd(0.7,1.3), x:rnd(-1,1), v:rnd(0.5,1), r:rnd(0.5,1) }));
  let t=0;
  return (g, W, H, dt, bright, F)=>{
    t+=dt*F.v; const w=H*F.s, cx=W/2, y1=H*F.y, flare=1.10;
    /* 水體：往下微微張開 */
    g.save(); g.beginPath(); g.moveTo(cx-w/2,-2); g.lineTo(cx+w/2,-2); g.lineTo(cx+w/2*flare,y1); g.lineTo(cx-w/2*flare,y1); g.closePath(); g.fillStyle='#dbe8f1'; g.fill(); g.clip();
    const strip=(L2)=>{ const [c,sv,kw]=L2, ww=w*flare*kw, hh=H*1.25, o=(t*sv*H*0.9)%hh; g.drawImage(c,cx-ww/2,o,ww,hh+1); g.drawImage(c,cx-ww/2,o-hh,ww,hh+1); };
    strip(L[0]); strip(L[1]); strip(L[2]);
    /* 圓柱的明暗：兩側兩階硬邊的暗帶 */
    g.fillStyle='rgba(58,92,128,0.26)'; for(const d of [0.17,0.08]) for(const sgn of [-1,1]){ const a=cx+sgn*w*flare/2, b=a-sgn*w*d; g.fillRect(Math.min(a,b),0,Math.abs(a-b),y1); }
    g.restore();
    g.save(); g.beginPath(); g.rect(0,0,W,y1); g.clip(); strip(L[3]); g.restore();
    /* 落點：水面上三圈往外擴的泡沫＋一團往上濺的水花（平塗的圓瓣） */
    for(let i=0;i<3;i++){ const k=(t*0.35+i/3)%1; g.strokeStyle=`rgba(235,247,255,${(0.75*(1-k)).toFixed(2)})`; g.lineWidth=H*0.008*(1-k*0.6); g.beginPath(); g.ellipse(cx,y1+H*0.012,w*(0.55+k*0.75),H*(0.022+k*0.035),0,0,6.283); g.stroke(); }
    for(const [col,kr,ph] of [['rgba(190,214,230,0.9)',1.3,0],['#ffffff',0.85,9]]){ g.fillStyle=col; g.beginPath(); g.moveTo(cx-w*0.74,y1+H*0.012); const N=34;   // 尖碎的水花：一排高低跳動的尖瓣，中間高兩側低
      for(let i=0;i<=N;i++){ const u=(i/N)*2-1, j=0.5+0.5*Math.sin(t*(6+(i*7)%5)+i*2.7+ph), a=H*0.062*kr*(1-0.72*u*u)*(i%2 ? 0.45+0.75*j : 0.22+0.12*j); g.lineTo(cx+u*w*0.72, y1+H*0.012-a); }
      g.lineTo(cx+w*0.74,y1+H*0.012); g.ellipse(cx,y1+H*0.012,w*0.74,H*0.014,0,0,Math.PI); g.fill(); }
    g.fillStyle='#ffffff'; g.beginPath(); for(const p of sp){ p.t+=dt*F.v*1.2*p.k; if(p.t>1){ p.t-=1; p.x=rnd(-1,1); p.v=rnd(0.3,1); }   // 水珠合成一筆 fill（12-18 效能）
      const x=cx+p.x*w*(0.5+p.t*0.4), y=y1-H*0.13*p.v*4*p.t*(1-p.t), r=H*0.0042*p.r*(1-p.t*0.5); g.moveTo(x+r*0.7,y); g.ellipse(x,y,r*0.7,r*1.5,0,0,6.283); } g.fill();
    if(bright<1){ g.globalCompositeOperation='source-atop'; g.fillStyle=`rgba(0,0,0,${1-bright})`; g.fillRect(0,0,W,H); g.globalCompositeOperation='source-over'; }
  };
}
