/* 劈落的刀光（12-16 米夏）：沿刀尖弧線畫一道銀色月牙。**唯一的畫法**（鐵律 7）——
   遊戲（enemy.guardArc）與刀光編輯頁（tools/enemy_review/arc_editor.js）都叫這一支，頁面看到的就是遊戲裡的。葉節點，不 import 任何東西。
   q＝二次曲線 [起x,起y, 控x,控y, 終x,終y]（立繪座標）；整組一起平移／縮放／旋轉，畫出來就是同一道刀光平移／縮放／旋轉。 */
export const ARC_SWEEP=90, ARC_LIFE=300;   // 掃出來 90ms；300ms 淡完（前 35% 全亮）
/* 起刀慢慢長、過了 peak 急收成尖（不對稱，才是「揮出去」不是一圈環）。 */
export const swing=(wMax, peak, grow, cut)=>t=>wMax*(t<peak ? Math.pow(t/peak, grow) : Math.pow((1-t)/(1-peak), cut));
export function guardArcSvg(q, id, view){
  const P=t=>[0,1].map(i=>(1-t)*(1-t)*q[i]+2*(1-t)*t*q[i+2]+t*t*q[i+4]), mx=(q[0]+q[4])/2, my=(q[1]+q[5])/2, w=swing(0.24,0.8,1.3,0.6), N=48, pts=f=>Array.from({length:N+1},(_,k)=>f(k/N).map(v=>v.toFixed(0)).join(' '));
  const band=(o,k)=>'M'+pts(t=>{ const [x,y]=P(t); return [x+(mx-x)*o,y+(my-y)*o]; }).join(' L')+' L'+pts(t=>{ const [x,y]=P(t), v=o+w(t)*k; return [x+(mx-x)*v,y+(my-y)*v]; }).reverse().join(' L')+'Z';
  const line='M'+pts(P).join(' L'), sw=Math.max(900, Math.hypot(q[0]-q[4],q[1]-q[5]));   // 掃出遮罩的筆寬：刀光放大也蓋得滿
  return `<svg viewBox="${view||'-500 -500 2000 2000'}" width="100%" height="100%" style="overflow:visible"><mask id="${id}" maskUnits="userSpaceOnUse" x="-3000" y="-3000" width="7000" height="7000"><path d="${line}" pathLength="1" fill="none" stroke="#fff" stroke-width="${sw.toFixed(0)}" stroke-dasharray="1 2" stroke-dashoffset="1"/></mask><g mask="url(#${id})"><path d="${band(0,1)}" fill="#fff"/><path d="${band(0.34,0.16)}" fill="#fff" opacity=".7"/></g></svg>`;
}
