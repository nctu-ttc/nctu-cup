// 官網與管理首頁共用：消息類別、某一屆成績的呈現
import { ANN_ORDER, ANN_NAME } from '../live/js/model.js';
import { icon } from '../live/js/ui.js';
import { toCn } from '../js/util.js';
import { esc } from './md.js';

export const CATS = ['公告', '報名', '賽程', '成績', '其他'];
const edNum = ed => { for (let n = 1; n <= 60; n++) if (`第${toCn(n)}屆` === ed) return n; return 0; };

/** 某一屆的成績（冠亞季），內文寫 {{results:第十三屆}} 時用；第十三屆起附完整賽程連結 */
export function resultsHtml(hist, edition, base) {
  const y = hist.find(h => h.edition === edition);
  if (!y) return `<p class="muted">${esc(edition)}成績還沒公布。</p>`;
  const n = edNum(edition);
  const evs = ANN_ORDER.filter(ev => (y.p[ev] || []).length);
  return `<div class="sres"><div class="agrid">${evs.map(ev => `<div class="ab"><h3>${ANN_NAME[ev]}</h3>${y.p[ev].map(([l, v]) => `<div class="al"><span class="lb">${esc(l)}</span><span>${esc(v)}</span></div>`).join('')}</div>`).join('')}</div>
    ${n >= 13 ? `<a class="sbtn" href="${base}live/?ed=${n}">${icon('bracket')}${esc(edition)}完整賽程與比分</a>` : ''}</div>`;
}
