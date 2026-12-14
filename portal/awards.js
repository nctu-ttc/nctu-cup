// 管理首頁：頒獎照片。每一屆每個項目一張，官網的歷屆成績與成績公告消息會帶出來。
// 原圖存在 awardimg/屆/項目（點開才載入），縮圖存在 awardthumb/屆/項目（列表用）。
import { ANN_ORDER, ANN_NAME } from '../live/js/model.js';
import { histKey } from '../live/js/history.js';
import { awardPath } from '../site/site-data.js';

let C = null; // { db, database, once, render, toast, icon, esc, askDel, mergeHistory }
const st = { open: false, hist: null, ed: '', th: {}, busy: '' };
export const awardsInit = ctx => { C = ctx; };

async function load() {
  const { db, database, once } = C;
  const h = await once(() => db.get(db.ref(database, 'history')).then(x => x.val()).catch(() => null));
  st.hist = C.mergeHistory(h); st.ed = st.ed || (st.hist[0] || {}).edition || '';
  await loadEd(); C.render();
}
async function loadEd() {
  const { db, database, once } = C, k = histKey(st.ed);
  if (!st.ed || st.th[k]) return;
  st.th[k] = (await once(() => db.get(db.ref(database, awardPath('thumb', st.ed))).then(x => x.val()).catch(() => null))) || {};
}

export function awardsPanel() {
  const { icon, esc } = C;
  const head = `<div class="row phead" data-popen="awOpen" role="button" tabindex="0" aria-expanded="${st.open}"><h2 style="margin:0">${icon('camera')}頒獎照片</h2><span class="spacer"></span>${icon(st.open ? 'chevup' : 'chevdown')}</div>`;
  if (!st.open) return `<div class="panel">${head}</div>`;
  if (!st.hist) return `<div class="panel">${head}<p class="muted">讀取中。</p></div>`;
  const y = st.hist.find(x => x.edition === st.ed) || { p: {} }, th = st.th[histKey(st.ed)] || {};
  const evs = ANN_ORDER.filter(ev => (y.p[ev] || []).length);
  return `<div class="panel">${head}
    <div class="row" style="margin:10px 0"><select data-awed>${st.hist.map(x => `<option value="${esc(x.edition)}" ${x.edition === st.ed ? 'selected' : ''}>${x.year} ${esc(x.edition)}</option>`).join('')}</select></div>
    <div class="awgrid">${evs.map(ev => `<div class="awc">
      ${th[ev] ? `<img src="${th[ev]}" alt="">` : `<div class="awnone">${icon('camera')}</div>`}
      <div class="row" style="gap:6px"><b class="small">${ANN_NAME[ev]}</b><span class="spacer"></span>
        ${st.busy === ev ? '<span class="small muted">上傳中</span>' : `<label class="btn ghost sm" title="${th[ev] ? '換照片' : '上傳照片'}" aria-label="${th[ev] ? '換照片' : '上傳照片'}">${icon('upload')}<input type="file" accept="image/*" hidden data-awup="${ev}"></label>
        ${th[ev] ? `<button class="btn ghost sm" data-awdel="${ev}" title="刪除" aria-label="刪除">${icon('trash')}</button>` : ''}`}</div></div>`).join('') || '<p class="muted">這一屆沒有名次資料。</p>'}</div></div>`;
}

/** 縮成指定寬度的 JPEG，太大就再縮 */
function jpeg(bmp, steps, max) {
  let url = '';
  for (const [W, q] of steps) {
    const w = Math.min(W, bmp.width), c = document.createElement('canvas'); c.width = w; c.height = Math.round(bmp.height * w / bmp.width);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); url = c.toDataURL('image/jpeg', q); if (url.length < max) break;
  }
  return url;
}
async function upload(ev, file) {
  const { db, database, once } = C;
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => createImageBitmap(file));
  const full = jpeg(bmp, [[1600, 0.8], [1280, 0.72], [1000, 0.65]], 600000);
  const thumb = jpeg(bmp, [[560, 0.7], [440, 0.62]], 60000);
  if (full.length >= 780000) throw new Error('圖片太大');
  await once(() => db.update(db.ref(database), { [awardPath('img', st.ed, ev)]: full, [awardPath('thumb', st.ed, ev)]: thumb }));
  (st.th[histKey(st.ed)] = st.th[histKey(st.ed)] || {})[ev] = thumb;
}
const fail = e => C.toast(/permission/i.test(e.message || '') ? '資料庫規則尚未更新' : e.message);

export function awardsToggle(open) { st.open = open; if (open && !st.hist) load(); }
/** 處理了回傳 true */
export async function awardsClick(t) {
  const ev = t.dataset.awdel; if (!ev) return false;
  if (!(await C.askDel(`刪除${st.ed}${ANN_NAME[ev]}的頒獎照片？`, ''))) return true;
  const { db, database, once } = C;
  try { await once(() => db.update(db.ref(database), { [awardPath('img', st.ed, ev)]: null, [awardPath('thumb', st.ed, ev)]: null })); delete st.th[histKey(st.ed)][ev]; C.render(); C.toast('已刪除'); } catch (e) { fail(e); }
  return true;
}
export async function awardsChange(t) {
  if ('awed' in t.dataset) { st.ed = t.value; await loadEd(); C.render(); return true; }
  const ev = t.dataset.awup; if (!ev || !t.files[0]) return false;
  st.busy = ev; C.render();
  try { await upload(ev, t.files[0]); C.toast('已上傳'); } catch (e) { fail(e); }
  st.busy = ''; C.render(); return true;
}
