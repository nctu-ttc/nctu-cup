// 失物招領：大會拍照上傳（lost/ 頁面），參賽者在即時賽程查看。資料放在資料庫 lost，所有人可讀、管理員可寫；
// 上傳者另外放在 lostby，只有管理員讀得到。
import { FIREBASE } from './config.js';
import { esc, icon } from './ui.js';

export const LOST_NOTE = '賽事期間：請至大會台領取。\n賽事結束後：請私訊交大盃粉絲專頁或來信，說明物品特徵與遺失時間，確認後協助寄送，運費由失主自付。';

const fmt = ts => { const d = new Date(ts); return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };

/** 待領取的在前、已領取的在後，各自由新到舊 */
export const lostItems = v => Object.entries((v && v.items) || {}).map(([id, x]) => ({ id, ...x })).sort((a, b) => !!a.got - !!b.got || b.ts - a.ts);

/** 一張照片配描述、上傳時間與領取狀態。by：管理頁才給，{ n 姓名, e 帳號 } */
export const lostCard = (x, admin, by) => `<figure class="lcard${x.got ? ' got' : ''}"><img src="${esc(x.img)}" alt="${esc(x.t || '失物')}" loading="lazy" data-limg>
  <figcaption><span class="lst">${x.got ? '已領取' : '待領取'}</span><span>${esc(x.t || '')}</span><span class="muted small">${fmt(x.ts)} 上傳</span>
    ${admin ? `<span class="muted small lby">${by ? `${icon('user')}<span>${by.n ? `${esc(by.n)}<br>` : ''}${esc(by.e)}</span>` : ''}</span>` : ''}</figcaption>
  ${admin ? `<div class="row lact"><button class="btn ghost sm" data-lgot="${esc(x.id)}" aria-pressed="${!!x.got}">${icon('check')}${x.got ? '取消' : '已領取'}</button><span class="spacer"></span><button class="btn ghost sm px" data-ldel="${esc(x.id)}" aria-label="刪除" title="刪除">${icon('trash')}</button></div>` : ''}</figure>`;

const noteHtml = v => `<div class="lnote">${esc((v && v.note) || LOST_NOTE).split('\n').map(l => `<div>${l}</div>`).join('')}</div>`;

// ---------------- 即時賽程的失物招領視窗 ----------------
let host = null;
export async function openLost() {
  if (!host) { host = document.createElement('div'); host.id = 'lostm'; document.body.append(host); }
  const shell = body => { host.innerHTML = `<div class="modal-bg" data-lbg><div class="modal lmodal"><div class="row"><h2 style="margin:0">${icon('bag')} 失物招領</h2><span class="spacer"></span><button class="btn ghost sm" data-lclose aria-label="關閉">${icon('close')}</button></div>${body}</div></div>`;
    host.querySelector('[data-lbg]').onclick = ev => { if (ev.target.matches('[data-lbg]') || ev.target.closest('[data-lclose]')) host.innerHTML = ''; }; };
  shell('<p class="muted">讀取中。</p>');
  try {
    const r = await fetch(`${FIREBASE.databaseURL}/lost.json`, { cache: 'no-store' });
    const v = r.ok ? await r.json() : null, l = lostItems(v);
    if (!host.innerHTML) return;
    shell(`${noteHtml(v)}${l.length ? `<div class="lgrid">${l.map(x => lostCard(x)).join('')}</div>` : '<p class="muted">目前沒有失物。</p>'}`);
  } catch (e) { shell('<p class="muted">讀取失敗，請稍後再試。</p>'); }
}
export const lostButton = () => `<button class="tbtn keep" data-lost title="失物招領">${icon('bag')}<span class="lfull">失物招領</span><span class="lshort">失物</span></button>`;
export { noteHtml as lostNoteHtml };

// 點照片放大，再點一下關閉
document.addEventListener('click', ev => {
  const z = document.getElementById('lzoom');
  if (z && ev.target.closest('#lzoom')) { z.remove(); return; }
  const im = ev.target.closest('img[data-limg]'); if (!im) return;
  const o = document.createElement('div'); o.id = 'lzoom'; o.innerHTML = `<img src="${im.src}" alt="">`; document.body.append(o);
});
