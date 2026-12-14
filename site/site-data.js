// 官網與管理首頁共用：消息類別、某一屆成績的呈現、頒獎照片的資料位置
import { ANN_ORDER, ANN_NAME } from '../live/js/model.js';
import { icon } from '../live/js/ui.js';
import { toCn } from '../js/util.js';
import { histKey } from '../live/js/history.js';
import { esc } from './md.js';

export const CATS = ['公告', '報名', '賽程', '成績', '其他'];
export const FB_URL = 'https://www.facebook.com/p/%E4%BA%A4%E5%A4%A7%E7%9B%83%E5%85%A8%E5%9C%8B%E5%A4%A7%E5%B0%88%E6%A0%A1%E9%99%A2%E6%A1%8C%E7%90%83%E9%8C%A6%E6%A8%99%E8%B3%BD-100054286609627/';
/** 臉書圖示（藍底白字） */
export const FB_ICON = '<svg class="icon fbi" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="12" fill="#1877F2"/><path d="M14.6 23.7v-8.1h2.7l.5-3.2h-3.2v-2c0-.9.4-1.7 1.8-1.7h1.4V5.9s-1.3-.2-2.5-.2c-2.6 0-4.2 1.5-4.2 4.4v2.3H8.4v3.2h2.6v8.1z" fill="#fff" stroke="none"/></svg>';
export const edNum = ed => { for (let n = 1; n <= 60; n++) if (`第${toCn(n)}屆` === ed) return n; return 0; };
/** 頒獎照片：awardthumb/屆/項目 是縮圖（列表用），awardimg/屆/項目 是原圖（點開才載入） */
export const awardPath = (kind, edition, ev) => `award${kind}/${histKey(edition)}${ev ? `/${ev}` : ''}`;

/**
 * 某一屆的成績（冠亞季），內文寫 {{results:第十三屆}} 時用，歷屆紀錄也用。
 * opt.thumbs：{ 項目: 縮圖 }；opt.mark：搜尋字詞要標示；opt.only：只列有搜尋到的項目；opt.link：附完整賽程按鈕
 */
export function resultsHtml(hist, edition, base, opt = {}) {
  const y = hist.find(h => h.edition === edition);
  if (!y) return `<p class="muted">${esc(edition)}成績還沒公布。</p>`;
  const n = edNum(edition), th = opt.thumbs || {}, key = opt.mark || '';
  const mark = v => (key && v.includes(key) ? esc(v).split(esc(key)).join(`<mark>${esc(key)}</mark>`) : esc(v));
  const evs = ANN_ORDER.filter(ev => (y.p[ev] || []).length && (!opt.only || y.p[ev].some(([, v]) => v.includes(key))));
  // 頒獎照片排成一列放在名次上面，名次表格保持整齊
  const ph = evs.filter(ev => th[ev]);
  return `<div class="sres">${ph.length ? `<div class="sphs">${ph.map(ev => `<button class="sph" data-full="${esc(edition)}|${ev}" aria-label="${ANN_NAME[ev]}頒獎照片"><img src="${th[ev]}" alt="${esc(edition)}${ANN_NAME[ev]}頒獎" loading="lazy"><span>${ANN_NAME[ev]}</span></button>`).join('')}</div>` : ''}<div class="agrid">${evs.map(ev => `<div class="ab"><h3>${ANN_NAME[ev]}</h3>${y.p[ev].map(([l, v]) => `<div class="al"><span class="lb">${esc(l)}</span><span>${mark(v)}</span></div>`).join('')}</div>`).join('')}</div>
    ${opt.link !== false && n >= 13 ? `<a class="sbtn" href="${base}live/?ed=${n}">${icon('bracket')}${esc(edition)}完整賽程與比分</a>` : ''}</div>`;
}
