/* ══ PC 鍵盤打數字盤（12-18 A.L.「讓pc版可以用鍵盤打數字格　九格zxc 123　16格zxcv 1234」）══
   鍵的位置＝格子的位置（上排數字鍵＝最上一列、zxc 那一排＝最下一列）：
     9 格：123 ／ qwe（asd 也行）／ zxc　　16 格：1234 ／ qwer ／ asdf ／ zxcv
   ⚠ 不是第二套判定：找出那一格中心「現在最上面的東西」送一次點擊，等於手指點在那裡 ——
     格子上蓋著棺蓋、纏布、小蜂就打到它們；盤面被選單／對話蓋住就打不到。
   ⚠ 用 `code`（實體鍵位）不用 `key`：中文輸入法開著也打得到。 */
const ROWS={ 3:[['Digit1','Digit2','Digit3'],['KeyQ KeyA','KeyW KeyS','KeyE KeyD'],['KeyZ','KeyX','KeyC']],
             4:[['Digit1','Digit2','Digit3','Digit4'],['KeyQ','KeyW','KeyE','KeyR'],['KeyA','KeyS','KeyD','KeyF'],['KeyZ','KeyX','KeyC','KeyV']] };
function indexOf(cols, code){ const R=ROWS[cols]; if(!R) return -1;
  for(let r=0;r<R.length;r++) for(let c=0;c<R[r].length;c++) if(R[r][c].split(' ').includes(code)) return r*cols+c;
  return -1; }
export function initBoardKeys(state){
  window.addEventListener('keydown', e=>{
    if(e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const t=e.target; if(t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName||''))) return;
    const i=indexOf(state.cols, e.code); if(i<0) return;
    const cell=state.cells && state.cells[i]; if(!cell || !cell.isConnected) return;
    const b=cell.getBoundingClientRect(); if(!b.width) return;
    const x=b.left+b.width/2, y=b.top+b.height/2, el=document.elementFromPoint(x,y), wrap=document.getElementById('gridWrap');
    if(!el || !(cell.contains(el) || (wrap && wrap.contains(el)))) return;   // 盤面外的層蓋著（暫停、結算、對話）
    e.preventDefault();
    const o={ bubbles:true, cancelable:true, composed:true, clientX:x, clientY:y, button:0, pointerId:1, pointerType:'mouse', isPrimary:true };
    el.dispatchEvent(new PointerEvent('pointerdown',{ ...o, buttons:1 })); el.dispatchEvent(new PointerEvent('pointerup',o)); el.dispatchEvent(new MouseEvent('click',o));
  }); }
