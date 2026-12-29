/* 地面爆炸衝擊波（葉節點，12-29 A.L. 暴走安雅 D：「以安雅為中心地面捲起衝擊波」「像中心爆炸的動畫效果」）
   連圖 8 格（GPT 照她的紫黑火燄畫的；tools/anim/deliver_groundburst.py）：爆閃 → 噴開 → 一圈火浪 → 撕開 → 塵煙散掉。
   程式只管「往外衝」：先極快、後減速地放大，外加炸飛的碎石。
   分前後兩張畫布：爆心線以上＝後半圈在角色背後、以下＝前半圈在角色前面，所以她站在爆炸正中央。
   groundBurst({ top, back, front, x, y, size })：back＝插在誰前面、front＝插在誰後面；x,y＝爆心（#top 座標）。回傳 stop()。 */
const SRC=new URL('../resources/enemy/fx/groundburst_violet.webp?v=022a3d9c', import.meta.url).href, CW=512, CH=300, CX=256, CY=170, RW=440;   // RW＝連圖裡火圈的寬
/* [第幾格, 播多久 ms, 開始寬, 結束寬]（寬＝火圈寬，敵窗寬的倍率） */
const SEQ=[[0,45,1.0,1.35],[1,95,0.95,1.35],[2,95,0.5,0.8],[3,170,0.8,1.12],[4,120,1.13,1.32],[5,130,1.33,1.45],[6,150,1.46,1.55],[7,150,1.56,1.62]], LIFE=SEQ.reduce((s,q)=>s+q[1],0);
const rnd=(a,b)=>a+Math.random()*(b-a);
let img=null;
export function warmGroundBurst(){ if(!img){ img=new Image(); img.src=SRC; if(img.decode) img.decode().catch(()=>{}); } return img; }
export function groundBurst({ top, back, front, x, y, size=1 }){
  warmGroundBurst(); const W=top.clientWidth, H=top.clientHeight, d=Math.min(2, window.devicePixelRatio||1);
  const mk=()=>{ const c=document.createElement('canvas'); c.className='ground-burst'; c.width=W*d; c.height=H*d; return c; }, cs=[mk(), mk()], gs=cs.map(c=>c.getContext('2d'));
  back.before(cs[0]); front.after(cs[1]);
  const S=Array.from({length:24},()=>({ a:rnd(0,6.283), v:rnd(0.25,0.75), up:rnd(0.12,0.42), s:rnd(0.006,0.017), q:rnd(0,6) }));   // 碎石
  let dead=false, raf=0; const t0=performance.now();
  const stop=()=>{ dead=true; cancelAnimationFrame(raf); cs.forEach(c=>c.remove()); };
  const tick=()=>{ if(dead) return; let e=performance.now()-t0; if(e>=LIFE) return stop(); raf=requestAnimationFrame(tick);
    gs.forEach(g=>{ g.setTransform(d,0,0,d,0,0); g.clearRect(0,0,W,H); });
    const t=e/LIFE; let n=0; while(e>=SEQ[n][1]) e-=SEQ[n++][1]; const [f,ms,a,b]=SEQ[n], k=(a+(b-a)*(e/ms))*W*size/RW;
    if(img.naturalWidth){ const up=CY*k, dn=(CH-CY)*k, l=x-CX*k, w=CW*k;
      gs[0].drawImage(img, f*CW,0,CW,CY, l,y-up,w,up); gs[1].drawImage(img, f*CW,CY,CW,CH-CY, l,y,w,dn); }
    const q=Math.min(1,t/0.8); if(q<1) for(const p of S){ const r=W*size*p.v*(1-(1-q)*(1-q)), s=W*p.s*size, g=gs[Math.sin(p.a)<0?0:1];
      g.save(); g.globalAlpha=1-q*q*q*q; g.translate(x+Math.cos(p.a)*r, y+Math.sin(p.a)*r*0.25-W*size*p.up*4*q*(1-q)); g.rotate(p.q+q*9); g.fillStyle='#241b30'; g.beginPath(); g.moveTo(-s,-s*0.5); g.lineTo(s*0.4,-s); g.lineTo(s,s*0.4); g.lineTo(-s*0.3,s); g.closePath(); g.fill(); g.restore(); }
  };
  tick(); return stop;
}
