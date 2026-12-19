/* ══ 對話編輯面板（✎，管理人）══ 12-15 由 story.js 抽出（A.L.：「飛行及戰鬥畫面的對話立繪調整走劇情編輯器一樣的格式」）。
   劇情／城鎮、戰鬥對白、飛行對白共用**這一張**：台詞／立繪／效果／插入／刪除／調整 六頁（鐵律 8）。
   這一支只管畫面與按鍵；「現在是哪一拍、怎麼寫進檔案」由呼叫端的 adapter 回答（三邊的資料格式不同）。
   樣式在 css/lineedit.css，由這裡自己掛（飛行頁沒有主遊戲的 style.css，同 loot.js 的作法）。

   createLineEditor(A)：
     id／host()／allowed()／line()／index()／nameOf(line)／text(line)（null＝改不了）
     faces(line) → { err } 或 { name, cur, items:[{key,label?,src}] }
     speakers() → [{id,name}]／defaultSpeaker(line)／fallbackSpeaker／exprs(id) → [名]|null
     previewFx(list|null)
     preview:{ face(誰, 差分鍵), end(), keep() } → 差分只換畫面不寫檔（12-19，A.L.：「選差分時要可以用上下鍵選擇 直接在上方預覽」）
       end＝放回原本台上的樣子、keep＝已寫檔，現在這樣就是對的；兩支都可以重複叫。「誰」＝faces() 的 who 或 speakers() 的 id
     setText(v)／setFace(k)／setKey('bubbleFx'|'shake', v|null)／insert(where,beat)／remove() → Promise<{ok,text}>
     tune:{ mount(host), unmount() }
   createTunePanel(T)：戰鬥與飛行的「調整」頁（劇情頁那一張另有工作室與眼睛工具，仍在 story.js；列的順序與樣式相同）。 */
import { i18nT } from '../i18n/scriptTr.js';
import { BUBBLE_FX, bubbleFxList } from './bubblefx.js';

/* 用到面板（或 ✎）那一刻才掛：一般玩家不多抓這一支。 */
export function mountLineCss(){
  if(document.querySelector('link[data-lineedit]')) return;
  const l=document.createElement('link'); l.rel='stylesheet'; l.dataset.lineedit='1';
  l.href=new URL('../css/lineedit.css'+(new URL(import.meta.url).search||''), import.meta.url).href;
  document.head.appendChild(l);
}

const lab = k=>String(k).replace(/^tut_/,'');   // 戰鬥對白的圖鍵有 `tut_` 前綴，給人看時拿掉
const esc = s=>String(s==null?'':s).replace(/[&<>"]/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
/* 面板裡的點擊與按鍵不准漏出去（會推進對白、會操舵）。 */
export function sealEvents(el){
  ['pointerdown','pointerup','click','touchstart','touchend','mousedown','keydown','keyup','wheel','contextmenu']
    .forEach(ev=>el.addEventListener(ev, e=>e.stopPropagation()));
}

/* ══ 差分下拉：↑↓ 逐張預覽（12-19，A.L.）══
   原生下拉攤開時按鍵不會通知網頁，所以滑鼠按下時改成**就地展開的清單**（`size`）；手機照用原生下拉。
   ↑↓＝預覽；Enter（或用滑鼠點一項）＝採用；Esc＝還原。`st` 由呼叫端保管，面板重畫後才接得回焦點與預覽中的那一張。
   o：{ preview(k), commit(k)|null（null＝這一格只是選著，沒有要寫檔）, cancel() } */
export const faceSt=()=>({ pv:null, focus:false, open:false });
export const pvText=k=>i18nT('預覽中：')+(k ? lab(k) : i18nT('（基本）'))+i18nT('　Enter 寫入／Esc 還原');
export function bindFaceSelect(sel, st, o){
  const orig=sel.value, coarse=window.matchMedia && matchMedia('(pointer:coarse)').matches;
  const grow=on=>{ st.open=on; if(!on) return sel.removeAttribute('size');
    sel.size=Math.max(2, Math.min(7, sel.options.length));
    sel.scrollTop=(sel.selectedIndex+.5)*sel.scrollHeight/sel.options.length-sel.clientHeight/2; };   // 展開／重畫後選著的那一項要看得到
  if(st.pv!=null) sel.value=st.pv;
  if(st.open) grow(true);
  if(st.focus) sel.focus({ preventScroll:true });
  let byKey=false;
  const show=()=>{ st.pv=sel.value; st.focus=true; o.preview(sel.value); };
  const take=()=>{ const k=sel.value; grow(false); if(o.commit){ st.pv=null; o.commit(k); } };
  sel.addEventListener('mousedown', e=>{ byKey=false; if(st.open || coarse || e.button) return; e.preventDefault(); sel.focus({ preventScroll:true }); grow(true); });
  sel.addEventListener('focus', ()=>{ st.focus=true; });
  sel.addEventListener('blur', ()=>setTimeout(()=>{ if(!sel.isConnected || document.activeElement===sel) return; st.focus=false; grow(false); }, 0));
  sel.addEventListener('keydown', e=>{
    e.stopPropagation();
    const d = e.key==='ArrowDown' ? 1 : (e.key==='ArrowUp' ? -1 : 0);
    if(d){ e.preventDefault(); const i=Math.max(0, Math.min(sel.options.length-1, sel.selectedIndex+d)); if(i!==sel.selectedIndex){ sel.selectedIndex=i; show(); } }
    else if(e.key==='Enter'){ e.preventDefault(); if(st.pv!=null) take(); else grow(false); }
    else if(e.key==='Escape'){ e.preventDefault(); st.pv=null; sel.value=orig; grow(false); o.cancel(); }
    else byKey=true;                        // 打字母跳選：當成預覽，不寫檔
  });
  sel.addEventListener('change', ()=>{ if(byKey){ byKey=false; return show(); } if(!o.commit) show(); take(); });
}

/* 立繪調整工作室的左右選角（沒有「這一拍」可寫）：「儲存」記住左右是誰、哪張差分，下次開工作室直接擺上（劇情 'normal'／飛行 'flight' 各一份，存在這個瀏覽器）。 */
const PICK_KEY='tivot_tune_pick_v1';
const pickAll=()=>{ try{ return JSON.parse(localStorage.getItem(PICK_KEY)||'{}')||{}; }catch(_){ return {}; } };
export const pickLoad=where=>pickAll()[where]||{ L:null, R:null };
export const pickSame=(where, sel)=>JSON.stringify([pickLoad(where).L||null, pickLoad(where).R||null])===JSON.stringify([sel.L||null, sel.R||null]);
export function pickSave(where, sel){
  try{ const a=pickAll(); a[where]={ L:sel.L||null, R:sel.R||null }; localStorage.setItem(PICK_KEY, JSON.stringify(a)); return { ok:true, text:i18nT('左右角色與差分（下次開工作室會直接擺上）') }; }
  catch(e){ return { ok:false, text:String(e) }; }
}
/* 工作室的差分下拉：每預覽一張面板就重畫一次，原本那張要記在 st.from，Esc 才回得去。put(差分) ＝上台。 */
export function bindPickSelect(sel, st, put){
  const was=sel.value;
  bindFaceSelect(sel, st, {
    preview:k=>{ if(st.from===undefined) st.from=was; put(k); },
    commit:k=>{ st.from=undefined; put(k); },
    cancel:()=>{ const k=st.from; st.from=undefined; if(k!==undefined) put(k); } });
}

export function createLineEditor(A){
  let lastLine=null, pvKey=null, exSt=faceSt(), gridFocus=false;
  const endPv=()=>{ pvKey=null; exSt=faceSt(); A.preview.end(); };
  let tab=null, arm=null, msg='', fxSel=null;
  const ins={ where:'after', speaker:null, expr:'', text:'', fx:[] };
  const $p=()=>document.getElementById(A.id);

  function open(t){
    if(!A.allowed()) return;
    const host=A.host(); if(!host) return;
    mountLineCss();
    let p=$p();
    if(!p){ p=document.createElement('div'); p.id=A.id; p.className='line-edit'; sealEvents(p); host.appendChild(p); }
    endPv(); gridFocus=true;
    tab = t || tab || 'text'; arm=null; msg=''; fxSel=null;
    render();
  }
  function close(){
    if(!tab) return;
    tab=null; endPv(); A.tune.unmount();
    const p=$p(); if(p) p.remove();
    if(A.onClose) A.onClose();
  }
  const done=(r, ok)=>{ if(r){ msg = r.ok ? ok+i18nT('（')+r.text+i18nT('）') : i18nT('寫入失敗：')+r.text; } if(tab) render(); };
  const run=(pr, ok)=>{ if(!pr) return; msg=i18nT('寫入中…'); render(); Promise.resolve(pr).then(r=>done(r, ok)); };

  function render(){
    const p=$p(); if(!p || !tab) return;
    const line=A.line();
    if(line!==lastLine){ lastLine=line; endPv(); }   // 換了一拍：沒寫檔的預覽收掉
    const tabs=[['text',i18nT('台詞')],['face',i18nT('立繪')],['fx',i18nT('效果')],['ins',i18nT('插入')],['del',i18nT('刪除')],['tune',i18nT('調整')]];
    const chips=(sel, attr)=>'<div class="ed-chips">'+BUBBLE_FX.map(([k,n,t])=>'<button data-'+attr+'="'+k+'" class="'+(sel.indexOf(k)>=0?'on':'')+(t==='mark'?' mk':'')+'">'+n+'</button>').join('')+'</div>';
    let body='';
    if(tab==='tune') body='<div data-tunehost></div>';
    else if(!line) body=i18nT('<div class="ed-note">現在沒有在播的對白</div>');
    else if(tab==='text'){
      const tx=A.text(line);
      body = tx==null
        ? i18nT('<div class="ed-note">⚠ 這一句依好感分段（textByTier），請直接改腳本檔</div>')
        : i18nT('<div class="ed-note">原始台詞（{N}／{P} 代換照原樣）</div><textarea data-t rows="3">')+esc(tx)+'</textarea>'
         +i18nT('<div class="ed-row"><button data-go="text" class="ed-go">存檔</button></div>');
    }else if(tab==='face'){
      const F=A.faces(line);
      body = F.err ? '<div class="ed-note">'+F.err+'</div>'
        : '<div class="ed-note">'+esc(F.name)+i18nT('　目前：')+esc(F.cur||i18nT('（基本）'))+i18nT('　方向鍵＝預覽、Enter 或點一張＝寫進這一拍</div>')
         +'<div class="ed-grid">'+F.items.filter(it=>it.src).map(it=>'<button data-face="'+esc(it.key)+'" class="'+(it.key===F.cur?'on':'')+'"><img loading="lazy" src="'+esc(it.src)+'"><span>'+esc(it.label||it.key)+'</span></button>').join('')+'</div>';
    }else if(tab==='fx'){
      if(fxSel===null) fxSel=bubbleFxList(line);
      /* 震動（ver -1881，Ray：「讓我可以在編輯中拿掉」）：這一拍的 `shake`（只抖框 'bubble'／全畫面 true）。 */
      const sk = line.shake==='bubble' ? 'bubble' : (line.shake ? 'screen' : 'none');
      body=i18nT('<div class="ed-note">對話框效果（可複選；點了先預覽，按「套用」才寫進這一拍）</div>')+chips(fxSel,'fxk')
         +i18nT('<div class="ed-row"><button data-fxclear>全部取消</button><button data-go="fx" class="ed-go">套用</button></div>')
         +i18nT('<div class="ed-note">震動（目前：')+({none:i18nT('無'),bubble:i18nT('只抖對話框'),screen:i18nT('全畫面')})[sk]+i18nT('）點一下就寫進這一拍</div>')
         +'<div class="ed-row">'+[['none',i18nT('無')],['bubble',i18nT('只抖對話框')],['screen',i18nT('全畫面')]].map(([k,n])=>
            '<button data-shake="'+k+'" class="'+(k===sk?'on':'')+'">'+n+'</button>').join('')+'</div>';
    }else if(tab==='ins'){
      const sps=A.speakers();
      if(!ins.speaker){ const d=A.defaultSpeaker(line); ins.speaker = d && sps.some(x=>x.id===d) ? d : A.fallbackSpeaker; }
      const ks=A.exprs(ins.speaker);
      body='<div class="ed-row"><button data-w="before" class="'+(ins.where==='before'?'on':'')+i18nT('">插在這一拍前</button>')
         +'<button data-w="after" class="'+(ins.where==='after'?'on':'')+i18nT('">插在這一拍後</button></div>')
         +i18nT('<div class="ed-row"><span>說話者</span><select data-sp>')+sps.map(x=>'<option value="'+x.id+'"'+(x.id===ins.speaker?' selected':'')+'>'+esc(x.name)+'</option>').join('')+'</select></div>'
         +(ks ? i18nT('<div class="ed-row"><span>差分</span><select data-ex><option value="">（基本）</option>')+ks.map(k=>'<option value="'+esc(k)+'"'+(k===ins.expr?' selected':'')+'>'+esc(lab(k))+'</option>').join('')+'</select></div>' : '')
         +i18nT('<textarea data-it rows="2" placeholder="台詞（空白＝無台詞拍）">')+esc(ins.text)+'</textarea>'
         +i18nT('<div class="ed-note">對話框效果（可複選）</div>')+chips(ins.fx,'ifx')
         +i18nT('<div class="ed-row"><button data-go="ins" class="ed-go">插入</button></div>');
    }else if(tab==='del'){
      const tx=A.text(line);
      body=i18nT('<div class="ed-note">刪掉這一拍：「')+esc(A.nameOf(line)||'')+i18nT('：')+esc(tx==null?i18nT('（分段台詞）'):tx)+i18nT('」</div>')
         +'<div class="ed-row"><button data-go="del" class="ed-go ed-danger">'+(arm==='del'?i18nT('確認刪除？'):i18nT('刪除這一拍'))+'</button></div>';
    }
    /* ⚠ 重畫前先把調整面板還回去 —— 它若還在上一次的 tunehost 裡，innerHTML 會把它一起銷毀。 */
    A.tune.unmount();
    const sc=p.scrollTop, hadFocus=p.contains(document.activeElement);
    p.innerHTML='<div class="ed-head">'+tabs.map(([k,n])=>'<button data-tab="'+k+'" class="'+(k===tab?'on':'')+'">'+n+'</button>').join('')
      +'<button data-x>✕</button></div>'
      +(line ? i18nT('<div class="ed-note">第 ')+(A.index()+1)+i18nT(' 拍・')+esc(A.nameOf(line)||i18nT('（演出拍）'))+'</div>' : '')
      +body+(msg ? '<div class="ed-msg'+(/失敗|⚠/.test(msg)?' bad':'')+'">'+esc(msg)+'</div>' : '');
    const th=p.querySelector('[data-tunehost]'); if(th) A.tune.mount(th);
    p.scrollTop=sc;

    p.querySelector('[data-x]').onclick=close;
    p.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{ endPv(); gridFocus=true; tab=b.dataset.tab; arm=null; msg=''; fxSel=null; p.scrollTop=0; render(); });
    const keep=()=>{ const it=p.querySelector('[data-it]'); if(it) ins.text=it.value; };
    p.querySelectorAll('[data-w]').forEach(b=>b.onclick=()=>{ keep(); ins.where=b.dataset.w; render(); });
    const sp=p.querySelector('[data-sp]'); if(sp) sp.onchange=()=>{ keep(); endPv(); ins.speaker=sp.value; ins.expr=''; render(); };
    const ex=p.querySelector('[data-ex]'); if(ex) bindFaceSelect(ex, exSt, {
      preview:k=>{ ins.expr=k; A.preview.face(ins.speaker, k); }, commit:null,
      cancel:()=>{ ins.expr=ex.value; A.preview.end(); } });
    const it=p.querySelector('[data-it]'); if(it) it.oninput=()=>{ ins.text=it.value; };
    const fs=[...p.querySelectorAll('[data-face]')];
    fs.forEach(b=>b.onclick=()=>{ pvKey=null;
      const pr=A.setFace(b.dataset.face); if(!pr) return;
      run(Promise.resolve(pr).then(r=>{ if(r && r.ok) A.preview.keep(); else A.preview.end(); return r; }), i18nT('已換差分')); });
    if(fs.length) faceKeys(p, fs, A.faces(line), hadFocus);
    gridFocus=false;
    const tog=(arr,k)=>{ const i=arr.indexOf(k); if(i>=0) arr.splice(i,1); else arr.push(k); };
    p.querySelectorAll('[data-fxk]').forEach(b=>b.onclick=()=>{ tog(fxSel,b.dataset.fxk); A.previewFx(fxSel); render(); });
    p.querySelectorAll('[data-ifx]').forEach(b=>b.onclick=()=>{ keep(); tog(ins.fx,b.dataset.ifx); render(); });
    const fxc=p.querySelector('[data-fxclear]'); if(fxc) fxc.onclick=()=>{ fxSel=[]; A.previewFx(null); render(); };
    p.querySelectorAll('[data-shake]').forEach(b=>b.onclick=()=>{ const k=b.dataset.shake, v = k==='bubble' ? 'bubble' : (k==='screen' ? true : null);
      run(A.setKey('shake', v), v ? i18nT('已設定震動') : i18nT('已拿掉震動')); });
    const go=p.querySelector('[data-go]'); if(go) go.onclick=()=>act(go.dataset.go, p);
  }
  /* 立繪頁的方向鍵：↑↓ 上下一列、←→ 前後一張，移到哪張台上就換哪張（只預覽）；Enter＝按下那一張＝寫檔。 */
  function faceKeys(p, fs, F, hadFocus){
    const at=k=>fs.findIndex(b=>b.dataset.face===String(k||''));
    const mark=b=>{ fs.forEach(x=>x.classList.toggle('pv', x===b)); };
    const note=k=>{ let m=p.querySelector('.ed-pv'); if(!m){ m=document.createElement('div'); m.className='ed-msg ed-pv'; p.querySelector('.ed-grid').before(m); } m.textContent=k==null ? '' : pvText(k); };
    let i=at(pvKey!=null ? pvKey : F.cur); if(i<0) i=0;
    if(pvKey!=null){ mark(fs[i]); note(pvKey); }
    if(gridFocus || hadFocus){ fs[i].focus({ preventScroll:true }); if(gridFocus) fs[i].scrollIntoView({ block:'nearest' }); }
    const cols=()=>{ const y=fs[0].offsetTop; const n=fs.findIndex(b=>b.offsetTop!==y); return n<0 ? fs.length : n; };
    p.querySelector('.ed-grid').addEventListener('keydown', e=>{
      const c=fs.indexOf(document.activeElement); if(c<0) return;
      if(e.key==='Escape'){ e.preventDefault(); if(pvKey==null) return; pvKey=null; A.preview.end(); mark(null); note(null); const o=Math.max(0, at(F.cur)); fs[o].focus(); return; }
      const d={ ArrowLeft:-1, ArrowRight:1, ArrowUp:-cols(), ArrowDown:cols() }[e.key]; if(!d) return;
      e.preventDefault();
      let n=c+d; if(n<0) n = d===-1 ? 0 : c; if(n>=fs.length) n=fs.length-1;
      if(n===c) return;
      pvKey=fs[n].dataset.face; fs[n].focus({ preventScroll:true }); fs[n].scrollIntoView({ block:'nearest' });
      mark(fs[n]); note(pvKey); A.preview.face(F.who, pvKey);
    });
  }
  function act(what, p){
    const line=A.line(); if(!line) return;
    if(what==='text'){
      const ta=p.querySelector('[data-t]'); if(!ta || ta.value===A.text(line)) return;
      return run(A.setText(ta.value), i18nT('已改台詞'));
    }
    if(what==='fx'){
      const v=(fxSel||[]).slice();
      const pr=A.setKey('bubbleFx', v.length ? (v.length===1 ? v[0] : v) : null);
      return run(Promise.resolve(pr).then(r=>{ if(r && r.ok) fxSel=null; return r; }), v.length ? i18nT('已套用效果') : i18nT('已拿掉效果'));
    }
    if(what==='del'){
      if(arm!=='del'){ arm='del'; return render(); }
      arm=null; return run(A.remove(), i18nT('已刪除'));
    }
    if(what==='ins'){
      const where=ins.where, beat={ speaker:ins.speaker||A.fallbackSpeaker, expr:ins.expr||null, text:ins.text||'', bubbleFx:ins.fx.slice() };
      return run(Promise.resolve(A.insert(where, beat)).then(r=>{ if(r && r.ok){ ins.text=''; ins.fx=[]; endPv(); } return r; }),
                 where==='before' ? i18nT('已插在前面') : i18nT('已插在後面（推進就演到它）'));
    }
  }
  return { open, close, render, isOpen:()=>!!tab, tab:()=>tab };
}

/* ══ 調整頁（戰鬥／飛行）══
   T：
     people() → [{ key, label }]
     info(key) → { path, live, v:{cm,yShift,fxShift}, expr, exprs:[名], beatNote,
                   side?:'L'|'R', blink?:{ mode, has }, eyes?:{ list, can }, stdCount }
     set(key, patch)／undo(key)／diff(key) → 字串（儲存前給人看）
     save(key)／std(key)／setExpr(key, 名)／setEyes(key, 值|null) → Promise<{ok,text}>；setSide(key,'L'|'R')
     preview:{ expr(key, 名) → 換了之後的 key, end(), keep() }（同上面的 preview）
     pick?:{ dirty(), save() → {ok,text} }（工作室的左右選角，跟著「儲存」一起存）
     prefix?() → html（工作室的選角列）／bindPrefix?(el) */
export const EYE_MARKS=['half','tremble','trembleslow','tear'];   // 同 eyefx.MARKS（飛行頁不載那一支）
export function createTunePanel(T){
  const el=document.createElement('div'); el.className='line-tune';
  let who=null, big=false, arm=null, msg='', bxSt=faceSt();
  const endPv=()=>{ bxSt=faceSt(); T.preview.end(); };
  const n=v=>(v==null?'—':(+v).toFixed(3).replace(/\.?0+$/,''));
  const wr=(pr, ok)=>{ msg=i18nT('寫入中…'); render(); Promise.resolve(pr).then(r=>{ if(r) msg=(r.ok?ok:i18nT('寫入失敗：'))+r.text; render(); }); };
  function render(){
    mountLineCss(); el.classList.add('on');
    const ps=T.people(), pre=T.prefix ? T.prefix() : '';
    if(!ps.length){ el.innerHTML=pre+i18nT('<div class="tn-empty">台上沒有立繪</div>'); if(T.bindPrefix) T.bindPrefix(el); return; }
    if(!ps.some(p=>p.key===who)) who=ps[ps.length-1].key;
    const c=T.info(who), pv=bxSt.pv, pickDirty=!!(T.pick && T.pick.dirty());   // pv：預覽中、還沒寫檔的差分
    const num=(lab,k,v,st,d,a,b)=>'<div class="tn-row"><span>'+lab+'</span><input data-in="'+k+'" type="number" step="'+st+'" value="'+n(v)+'"><button data-k="'+k+'" data-d="'+d+'">'+a+'</button><button data-k="'+k+'" data-d="'+(-d)+'">'+b+'</button></div>';
    el.innerHTML = pre
     +'<div class="tn-row tn-who">'+ps.map(p=>'<button data-who="'+esc(p.key)+'" class="'+(p.key===who?'on':'')+'">'+esc(p.label)+'</button>').join('')+'</div>'
     +(!c ? i18nT('<div class="tn-empty">這張立繪沒有取景值，不能調</div>') :
      '<div class="tn-path">'+esc(c.path)+'</div>'
     +(c.exprs ? i18nT('<div class="tn-row"><span>差分</span><select data-bx>')+i18nT('<option value="">（基本）</option>')
        +c.exprs.map(k=>'<option value="'+esc(k)+'"'+(k===c.expr?' selected':'')+'>'+esc(lab(k))+'</option>').join('')+'</select></div>'
        +'<div class="tn-path">'+esc(c.beatNote||'')+'</div>' : '')
     +num(i18nT('大小 cm'),'cm',c.v.cm,1,-1,i18nT('－'),i18nT('＋'))
     +num(i18nT('上下'),'yShift',c.v.yShift||0,1,1,'↑','↓')
     +num(i18nT('左右'),'fxShift',c.v.fxShift||0,0.005,0.005,'←','→')
     +(c.blink ? '<div class="tn-row"><span>'+i18nT('眨眼')+'</span><select data-blink'+(c.blink.has?'':' disabled')+'>'
        +[['one',i18nT('一般眨眼（平均時間單眨）')],['oneTwo',i18nT('一二拍眨眼')],['twoOne',i18nT('二一拍眨眼')],['off',i18nT('不眨眼')]]
          .map(([v,t])=>'<option value="'+v+'"'+(v===c.blink.mode?' selected':'')+'>'+t+'</option>').join('')+'</select>'
        +(c.blink.has?'':'<span class="tn-path">'+i18nT('（這張沒有眨眼補丁）')+'</span>')+'</div>' : '')
     +(c.eyes ? '<div class="tn-row"><span>'+i18nT('這一拍眼睛')+'</span>'
        +EYE_MARKS.map(k=>'<button data-eyes="'+k+'" class="'+(c.eyes.list.includes(k)?'on':'')+'"'+(c.eyes.can[k]?'':' disabled')+'>'
          +({half:i18nT('半眨'),tremble:i18nT('瞳顫快'),trembleslow:i18nT('瞳顫慢'),tear:i18nT('淚眼')})[k]+'</button>').join('')+'</div>' : '')
     +(c.side ? i18nT('<div class="tn-row"><span>站位</span><button data-sd="L" class="')+(c.side==='L'?'on':'')+i18nT('">站左</button><button data-sd="R" class="')+(c.side==='R'?'on':'')+i18nT('">站右</button></div>') : '')
     +'<div class="tn-row"><button data-act="big" class="'+(big?'on':'')+i18nT('">步進×5</button>')
     +'<button data-act="undo"'+(c.live||pv!=null?'':' disabled')+i18nT('>還原</button>')
     +'<button data-act="save" class="tn-save"'+(c.live||pv!=null||pickDirty?'':' disabled')+'>'+(arm==='save:'+who ? i18nT('確認寫入？') : i18nT('儲存'))+'</button>'
     +'<button data-act="std">'+(arm==='std:'+who ? i18nT('確認標準化？') : i18nT('標準化'))+'</button></div>')
     +(msg ? '<div class="tn-path" style="color:'+(/失敗/.test(msg)?'#e57373':'#8fd18f')+'">'+esc(msg)+'</div>' : '');
    if(T.bindPrefix) T.bindPrefix(el);
    const touch=()=>{ arm=null; msg=''; };
    el.querySelectorAll('[data-who]').forEach(b=>b.onclick=()=>{ endPv(); who=b.dataset.who; touch(); render(); });
    if(!c) return;
    const putFace=k=>{ bxSt.pv=null; bxSt.open=false; return Promise.resolve(T.setExpr(who, k)).then(r=>{ if(r && r.ok) T.preview.keep(); else T.preview.end(); return r; }); };
    const bx=el.querySelector('[data-bx]'); if(bx) bindFaceSelect(bx, bxSt, {
      preview:k=>{ who=T.preview.expr(who, k)||who; arm=null; msg=pvText(k); render(); },
      commit:k=>wr(putFace(k), i18nT('已換差分，寫入：')),
      cancel:()=>{ endPv(); touch(); render(); } });
    el.querySelectorAll('input[data-in]').forEach(i=>i.onchange=()=>{ const v=parseFloat(i.value); if(isFinite(v)){ T.set(who, { [i.dataset.in]:v }); touch(); } render(); });
    el.querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>{ const k=b.dataset.k, d=parseFloat(b.dataset.d)*(big?5:1);
      T.set(who, { [k]:Math.round(((+c.v[k]||0)+d)*1000)/1000 }); touch(); render(); });
    const bl=el.querySelector('[data-blink]'); if(bl) bl.onchange=()=>{ T.set(who, { blink:bl.value }); touch(); render(); };
    el.querySelectorAll('[data-eyes]').forEach(b=>b.onclick=()=>{
      const k=b.dataset.eyes, had=c.eyes.list;
      let nx=had.includes(k) ? had.filter(x=>x!==k) : had.filter(x=>!(k!=='half' && x!=='half')).concat([k]);   // 瞳顫快／慢／淚眼三選一（半眨可疊）
      nx=EYE_MARKS.filter(x=>nx.includes(x));
      wr(T.setEyes(who, nx.length ? (nx.length===1 ? nx[0] : nx) : null), i18nT('這一拍眼睛已寫入：'));
    });
    el.querySelectorAll('[data-sd]').forEach(b=>b.onclick=()=>{ if(b.dataset.sd===c.side) return; T.setSide(who, b.dataset.sd); touch(); render(); });
    el.querySelectorAll('[data-act]').forEach(b=>{ const a=b.dataset.act;
      if(a==='big') b.onclick=()=>{ big=!big; render(); };
      if(a==='undo') b.onclick=()=>{ if(c.live) T.undo(who); if(pv!=null) endPv(); touch(); render(); };
      /* ⚠ 不用 window.confirm（ver -1824）：預覽視窗會吞掉、當成取消。面板上按兩下。 */
      if(a==='save') b.onclick=()=>{ if(c.live && arm!=='save:'+who){ arm='save:'+who; msg=i18nT('再按一次「儲存」寫入：')+T.diff(who); return render(); } arm=null;
        /* 大小／位置 → 預覽中的差分 → 工作室的選角，有哪樣存哪樣；前一樣失敗就停。 */
        const jobs=[]; if(c.live) jobs.push(()=>T.save(who)); if(pv!=null) jobs.push(()=>putFace(pv)); if(pickDirty) jobs.push(()=>T.pick.save());
        wr(jobs.reduce((p,j)=>p.then(a=>a.ok ? Promise.resolve(j()).then(r=>({ ok:!!(r&&r.ok), text:[a.text, r&&r.text].filter(Boolean).join(i18nT('；')) })) : a), Promise.resolve({ ok:true, text:'' })), i18nT('已寫入：')); };
      if(a==='std') b.onclick=()=>{ if(arm!=='std:'+who){ arm='std:'+who; msg=i18nT('再按一次「標準化」：')+i18nT('全部 ')+c.stdCount+i18nT(' 張 → cm ')+n(c.v.cm)+i18nT('，上下 ')+n(c.v.yShift||0)+i18nT('，左右 ')+n(c.v.fxShift||0); return render(); } arm=null; wr(T.std(who), i18nT('已標準化：')); };
    });
  }
  return { el, render,
    mount(h){ h.appendChild(el); render(); },
    reset(){ bxSt=faceSt(); msg=''; },
    unmount(){ if(el.parentNode) el.parentNode.removeChild(el); },
    pick(k){ who=k; arm=null; msg=''; } };
}
