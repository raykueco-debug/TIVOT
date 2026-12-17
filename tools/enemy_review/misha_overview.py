"""米夏已交件動作總覽（每支附 chk 連結）→ misha_overview.html（8135 開；候選片的圖讀 8130）。重跑即更新。一頁全部同時播、同一把尺（人一樣大）。"""
import json, os, glob
A='resources/enemy/anim/'; O='C:/Users/Ray Ku/Desktop/ComfyUI-master/tivot_wan/out/'; W='http://localhost:8130/'
VIEW=[-500,-510,2100,2180]; B1=[-300,-265,1800,1869]; B2=[-625,-586,2250,2250]
def game(d,t,view=None):
    j=json.load(open(A+d+'/anim.json')); return dict(t=t,s=d,f=[f'/{x}' for x in sorted(glob.glob(A+d+'/frame_*.webp'))],box=j.get('box'),fps=j.get('fps',12),loop=j.get('loop'),view=view or VIEW,rects=j.get('rects'),px=j.get('px'))
def out(d,t,box,fps=24,loop=False,view=None):
    f=sorted(glob.glob(O+d+'/frame_*.webp'));
    if not f: print('沒有',d); return None
    return dict(t=t,s=d,f=[W+d+'/'+os.path.basename(x) for x in f],box=box,fps=fps,loop=loop,view=view or VIEW)
F=[0,0,1,1]; E='export/'; N='enemy/anim/'
def chk(x,done,src=None,raw=None,note=None):   # done＝遊戲裡那一支；src＝剪好的輸出；raw＝剪之前的全格（chk 記得當時的勾選）
    if x: x['l']=[['成品',done]]+([['剪好的',src]] if src else [])+([['剪之前全格',raw]] if raw else []); x['n']=note
    return x
def cut(k,t,c): return chk(game(f'man_misha_guard_{k}_v1',t),f'gameres/{N}man_misha_guard_{k}_v1',E+c,json.load(open(O+E+c+'/export.json'))['from'])
def recut(k,t,c):   # 12-16 再剪的六支：成品 v2，剪之前＝v1；最早的全格照留。B3 沒再剪
    if k=='B3': return cut(k,t,c)
    x=chk(game(f'man_misha_guard_{k}_v2',t),f'gameres/{N}man_misha_guard_{k}_v2',E+f'man_misha_guard_{k}_v1_cut',f'gameres/{N}man_misha_guard_{k}_v1'); x['l'].append(['最早全格',json.load(open(O+E+c+'/export.json'))['from']]); return x
def soft(k,t):   # seq 攤平成一拍一格
    x=game(f'man_misha_cut8s_{k}_v1',t,[-580,-450,2200,2140]); q=json.load(open(A+f'man_misha_cut8s_{k}_v1/anim.json'))['seq']; x['f']=[x['f'][i] for i in q]; x['rects']=[x['rects'][i] for i in q]; return x
S=[('副理剪的劈落四支（遊戲裡現在用這組）',[chk(soft(k,t),f'gameres/{N}man_misha_cut8s_{k}_v1',None,f'enemy_atk/misha_cut8s_{k}') for k,t in (('dl','右上往左下劈'),('ur','左下往右上挑'),('dr','左上往右下劈'),('ul','右下往左上挑'))]),
 ('A.L. 剪的劈落四支',[chk(game("man_misha_cut8_"+k+("_v2" if k=="ur" else "_v1"),t,[-580,-450,2200,2140]),f"gameres/{N}man_misha_cut8_"+k+("_v2" if k=="ur" else "_v1"),E+f'misha_cut8_{q}_cut','enemy_atk/misha_cut8_'+q.replace('_cut','')) for k,q,t in (('dl','dl','右上往左下劈'),('ur','ur_cut','左下往右上挑'),('dr','dr_v2','左上往右下劈'),('ul','ul_v2','右下往左上挑'))]),
 ('上一版的四支（已換下）',[recut(k,t,'misha_mix_'+c) for k,t,c in (('A2s','正手短劈','1_A2s_cut'),('B2w','反手大開','3_B2wide_cut'),('A3','正手到底','5_A3_cut'),('B1','反手上挑','7_B1_cut'))]),
 ('待機',[chk(game('man_misha_idle_v1','待機'),f'gameres/{N}man_misha_idle_v1'),chk(game('man_misha_ni_idle_s60','聖徒化待機',[0,0,1024,1536]),f'gameres/{N}man_misha_ni_idle_s60',None,'monsters/man_misha_ni_idle_s7')]),
 ('雙手硬擋（反擊／暴擊／BR 打中時）',[cut('heavy','雙手硬擋','misha_guard2h_full_cut')]),
 ('攻擊 A 關鍵格（遊戲裡攻擊時彈出的殘影圖）',[dict(t='攻擊圖 v2（GPT 重出，整個人不裁切）',s='man_misha_attack_v2.webp',f=['/resources/enemy/man_misha_attack_v2.webp'],box=[0,0,1,1],fps=24,loop=True,view=[0,0,1],l=[],n='靜態圖')]),
 ('米夏護衛倒下',[chk(game(f'man_misha_guards_hit_v1/guard_{i}',f'護衛 {i}',F),f'gameres/{N}man_misha_guards_hit_v1/guard_{i}') for i in (1,2,3)]),
 ('過場與插圖',[chk(out('_gameci/ci_misha_ni_v2','聖徒化 CI',F,16,True,F),'_gameci/ci_misha_ni_v2',E+'ci_misha_ni_burst77_cut','ci/ci_misha_ni_burst77'),chk(out('_gameci/ill_038_mishasting_v3','突刺插圖',F,24,True,F),'_gameci/ill_038_mishasting_v3'),
   chk(out('_gameci/ill_32_mishamarch_dawn_v1','行軍插圖（清晨）',F,24,True,F),'_gameci/ill_32_mishamarch_dawn_v1',note='已交件，遊戲還沒播這支（目前是靜態圖平移）')])]
S=[(n,[x for x in l if x]) for n,l in S]; print([(n,len(l)) for n,l in S])
for n,l in S:
    for x in l:
        for t,d in x['l']:
            q=d.replace('gameres/','C:/Users/Ray Ku/Desktop/TIVOT/resources/',1) if d.startswith('gameres/') else O+d
            assert glob.glob(q+'/frame_*.webp'),d
def page(S,name,title): open('tools/enemy_review/'+name,'w',encoding='utf8').write(('''<!doctype html><meta charset="utf-8"><title>米夏 已交件動作</title>
<style>body{margin:0;background:#14161c;color:#eee;font:16px/1.5 "Microsoft JhengHei",sans-serif;padding:0 14px 30px}header{position:sticky;top:0;background:#14161cf2;padding:10px 0;z-index:2;display:flex;gap:10px;align-items:center;flex-wrap:wrap}
h1{font-size:20px;margin:0 10px 0 0}h2{font-size:17px;margin:20px 0 8px;color:#f0c674}button{font:inherit;padding:4px 14px;background:#2b303c;color:#eee;border:1px solid #555;border-radius:6px;cursor:pointer}button.on{background:#b8862d}
.g{display:grid;grid-template-columns:repeat(auto-fill,minmax(var(--w,270px),1fr));gap:10px}.g.big{grid-template-columns:repeat(auto-fill,minmax(max(400px,var(--w,270px)),1fr))}.c{background:#1e222b;border-radius:8px;overflow:hidden}canvas{width:100%;display:block;background:#3d6e5a}.c b{display:block;padding:5px 9px 0}.c small{display:block;padding:0 9px 7px;color:#9aa;word-break:break-all}.c em{display:block;padding:0 9px 6px;color:#e5a06a;font-style:normal;font-size:14px}.c p{margin:0;padding:0 9px 10px;display:flex;gap:6px;flex-wrap:wrap}.c a{color:#cfe3ff;background:#2d4468;border-radius:5px;padding:3px 9px;text-decoration:none;font-size:14px}.c a:hover{background:#3d5f95}</style>
<header><h1>米夏 已交件動作</h1><span id=sp></span><span id=sz></span><button id=pz>暫停</button></header><div id=m></div>
<script>const S='''+json.dumps(S,ensure_ascii=False)+''';let sp=1,run=true;const C=[];
const pick=(el,a,def,fn)=>a.forEach(([t,v])=>{const b=document.createElement('button');b.textContent=t;b.className=v===def?'on':'';b.onclick=()=>{[...el.children].forEach(x=>x.className='');b.className='on';fn(v)};el.append(b,' ')});
pick(document.getElementById('sp'),[['正常速度',1],['半速',.5],['1/4 速',.25]],1,v=>sp=v);pick(document.getElementById('sz'),[['小','200px'],['中','270px'],['大','420px']],'270px',v=>document.body.style.setProperty('--w',v));
document.getElementById('pz').onclick=e=>{run=!run;e.target.textContent=run?'暫停':'播放'};
const io=new IntersectionObserver(es=>es.forEach(e=>{const c=e.target._c;c.vis=e.isIntersecting;if(c.vis&&!c.im){c.im=c.a.f.map(u=>{const i=new Image();i.src=u+'?v='+Date.now();return i})}}),{rootMargin:'400px'});
for(const [n,l] of S){const h=document.createElement('h2');h.textContent=n+'　'+l.length+' 支';const g=document.createElement('div');g.className='g'+(/劈落四支/.test(n)?' big':'');document.getElementById('m').append(h,g);
 for(const a of l){const d=document.createElement('div');d.className='c';const v=document.createElement('canvas'),one=a.view[2]===1;v.width=520;v.height=one?520:Math.round(520*2180/2100);d.append(v);d.insertAdjacentHTML('beforeend',`<b>${a.t}</b><small>${a.s}・${a.f.length} 格・${a.fps} fps</small>${a.n?`<em>${a.n}</em>`:''}<p>${a.l.map(([t,u])=>`<a target=_blank href="http://localhost:8130/player.html?q=misha#${u}">chk ${t}</a>`).join('')}</p>`);g.append(d);const c={a,v,x:v.getContext('2d'),t:0,k:-1};d._c=c;C.push(c);io.observe(d)}}
let last=performance.now();function tick(now){const dt=Math.min(now-last,100)*sp;last=now;for(const c of C){if(!c.vis||!c.im)continue;if(run)c.t+=dt;const a=c.a,n=a.f.length,hold=0,T=n*1000/a.fps+(a.loop?0:450);const u=c.t%T;c.u=u;const k=c.force!=null?c.force:a.loop?Math.floor(u*a.fps/1000)%n:Math.max(0,Math.min(n-1,Math.floor((u-hold)*a.fps/1000)));
 const i=c.im[k];if(k===c.k||!i.complete||!i.naturalWidth)continue;c.k=k;const W=c.v.width,H=c.v.height,w=a.view;c.x.clearRect(0,0,W,H);if(w[2]===1){const s=Math.min(W/i.naturalWidth,H/i.naturalHeight);c.x.drawImage(i,(W-i.naturalWidth*s)/2,(H-i.naturalHeight*s)/2,i.naturalWidth*s,i.naturalHeight*s)}else{const s=Math.min(W/w[2],H/w[3]),ox=(W-w[2]*s)/2,oy=(H-w[3]*s)/2,B=a.box,q=a.rects&&a.rects[k],b=q?[B[0]+q[0]*B[2]/a.px[0],B[1]+q[1]*B[3]/a.px[1],q[2]*B[2]/a.px[0],q[3]*B[3]/a.px[1]]:B;c.x.drawImage(i,ox+(b[0]-w[0])*s,oy+(b[1]-w[1])*s,b[2]*s,b[3]*s)}}requestAnimationFrame(tick)}requestAnimationFrame(tick);</script><script type=module src="arc_editor.js"></script>''').replace('米夏 已交件動作',title))
page(S,'misha_overview.html','米夏 已交件動作'); page(S[:2],'misha_guard_arc.html','米夏 劈落四支')   # 12-17 A.L.「我只要調劈落 其他不用進去」
