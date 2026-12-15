/* ══ 對話框效果（bubbleFx）══ 12-15 由 story.js 抽出：劇情／城鎮、戰鬥對白、飛行對白三邊共用這一份名單與圖示（鐵律 7）。
   葉模組：DOM 兩套用 `applyBubbleFx`（CSS 在 style.css 的 `.bf-*`）；飛行頁的框畫在 canvas 上，讀 BF_SVG 自己畫。 */
import { i18nT } from '../i18n/scriptTr.js';
export const BUBBLE_FX = [
  ['fear',i18nT('抖動（害怕）'),'move'], ['hit',i18nT('震動（受擊）'),'move'], ['shout',i18nT('吶喊'),'move'],
  ['whisper',i18nT('低語'),'move'], ['weak',i18nT('虛弱'),'move'], ['rage',i18nT('憤怒'),'move'],
  ['blush',i18nT('泛紅'),'move'],   // ver -2208（Ray 的薇拉馮德稿：「主角空白，對話框泛紅」）
  ['gloom',i18nT('三條線'),'mark'], ['sweat',i18nT('冷汗'),'mark'], ['vein',i18nT('怒筋'),'mark'],
  ['exclaim',i18nT('驚嘆'),'mark'], ['question',i18nT('疑問'),'mark'], ['heart',i18nT('心動'),'mark'], ['note',i18nT('哼歌'),'mark'],
  ['nervous',i18nT('緊張灑汗'),'mark'],   // ver -1883（Ray：「框加上緊張灑汗的特效」）；-1905 改：驚慌三珠汗（Ray 參考圖）
];
export const BF_SVG = {
  gloom:'<path d="M6 3v13M12 3v17M18 3v11" stroke="#9fb3d8" stroke-width="2.2" stroke-linecap="round" fill="none"/>',
  sweat:'<path d="M12 3C12 3 6 11 6 15a6 6 0 0 0 12 0c0-4-6-12-6-12z" fill="#9fd4ff" stroke="#3d7fb8" stroke-width="1.5"/><ellipse cx="9.6" cy="15" rx="1.3" ry="2.2" fill="#fff" opacity=".85"/>',
  vein:'<g fill="none" stroke="#e0443c" stroke-width="2.6" stroke-linecap="round"><path d="M4 9q5 0 5-5"/><path d="M15 4q0 5 5 5"/><path d="M20 15q-5 0-5 5"/><path d="M9 20q0-5-5-5"/></g>',
  exclaim:'<path d="M12 3v11" stroke="#f5d06b" stroke-width="3.2" stroke-linecap="round"/><circle cx="12" cy="19.5" r="2" fill="#f5d06b"/>',
  question:'<path d="M8 8a4 4 0 1 1 5.5 3.7c-1 .5-1.5 1.2-1.5 2.3v1" fill="none" stroke="#f5d06b" stroke-width="2.6" stroke-linecap="round"/><circle cx="12" cy="19.5" r="1.8" fill="#f5d06b"/>',
  heart:'<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z" fill="#ff7aa2" stroke="#c2185b" stroke-width="1.2"/>',
  /* 緊張灑汗（ver -1905，Ray 給的參考圖）：驚慌三珠汗 —— 淺藍水滴＋黑描邊＋白色高光，三滴各自朝外彈動（CSS `bfPanic`）。 */
  nervous:'<g transform="translate(7.5 8) rotate(40) scale(0.78)"><g class="sp"><path d="M0-6C2.6-3 4-.6 4 1.6a4 4 0 0 1-8 0C-4-.6-2.6-3 0-6z" fill="#a9d6f7" stroke="#111" stroke-width="1.05" stroke-linejoin="round"/><path d="M2.3.9a2.5 2.5 0 0 1-1.1 2.6" fill="none" stroke="#fff" stroke-width="1.1" stroke-linecap="round"/></g></g><g transform="translate(18.5 10.5) rotate(-68) scale(0.66)"><g class="sp"><path d="M0-6C2.6-3 4-.6 4 1.6a4 4 0 0 1-8 0C-4-.6-2.6-3 0-6z" fill="#a9d6f7" stroke="#111" stroke-width="1.05" stroke-linejoin="round"/><path d="M2.3.9a2.5 2.5 0 0 1-1.1 2.6" fill="none" stroke="#fff" stroke-width="1.1" stroke-linecap="round"/></g></g><g transform="translate(12.5 17.5) rotate(-78) scale(0.95)"><g class="sp"><path d="M0-6C2.6-3 4-.6 4 1.6a4 4 0 0 1-8 0C-4-.6-2.6-3 0-6z" fill="#a9d6f7" stroke="#111" stroke-width="1.05" stroke-linejoin="round"/><path d="M2.3.9a2.5 2.5 0 0 1-1.1 2.6" fill="none" stroke="#fff" stroke-width="1.1" stroke-linecap="round"/></g></g>',
  note:'<path d="M9 17V5l10-2v12" fill="none" stroke="#d4a94a" stroke-width="2"/><circle cx="7" cy="17" r="2.5" fill="#d4a94a"/><circle cx="17" cy="15" r="2.5" fill="#d4a94a"/>',
};
export const BF_KIND = Object.fromEntries(BUBBLE_FX.map(([k,,t])=>[k,t]));
export function bubbleFxList(line){
  return [].concat((line && line.bubbleFx) || []).filter(k=>BF_KIND[k]);
}
export function applyBubbleFx(bub, line){
  if(!bub) return;
  for(const [k] of BUBBLE_FX) bub.classList.remove('bf-'+k);
  const old=bub.querySelector('.bf-marks'); if(old) old.remove();
  const fx=bubbleFxList(line); if(!fx.length) return;
  void bub.offsetWidth;   // 同一幀拔了又掛會被合併，一次性的動畫（hit／shout）就不播
  const marks=[];
  for(const k of fx){
    if(BF_KIND[k]==='move') bub.classList.add('bf-'+k);
    else marks.push('<i class="bf-mark bf-m-'+k+'"><svg viewBox="0 0 24 24">'+BF_SVG[k]+'</svg></i>');
  }
  if(marks.length){ const m=document.createElement('div'); m.className='bf-marks'; m.innerHTML=marks.join(''); bub.appendChild(m); }
}
