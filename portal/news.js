// 管理首頁：公告（官方網站 nctu-ttc.tw 首頁與公告頁）。只有管理員能新增、修改、刪除。
// 公告存在資料庫 news/代號：{ d 日期, c 類別, t 標題, b 內文, ts }；內文圖片存在 newsimg/代號，附件存在 newsfile/代號。
// 屆數標籤和附件清單記在內文裡（見 site/md.js 的 splitBody），編輯時拆開、發布時合回去。
import { mdHtml, splitBody, joinBody, fileSize } from '../site/md.js';
import { CUR_ED, REG_ROOT } from '../live/js/config.js';
import { catOf, catList, resultsHtml, edNum } from '../site/site-data.js';

let C = null; // { db, database, once, render, toast, icon, esc, askDel, base, hist }
const st = { open: false, list: null, img: {}, edit: null, draft: null, hist: [] };
export const newsInit = ctx => { C = ctx; };

/** 各類別常用的標題；選單最下面可以自行輸入 */
const TITLES = {
  報名: ['報名時程公告', '報名開始', '社會團體組 額滿', '男子單打 額滿', '男子雙打 額滿', '男子團體 額滿', '寄發候補信件', '參賽名單核對'],
  賽程: ['賽程公布', '秩序冊與停車證說明', '大專組決賽籤表公告'],
  成績: ['成績公告'],
  其他: ['交大盃日期公告', '失物招領', '賽前提醒與線上點單教學'],
};
const imgKeys = b => [...String(b || '').matchAll(/\{\{img:([^}]+)\}\}/g)].map(m => m[1]);
/** 只讀正在編輯的那一則用到的照片，不整批下載 */
async function loadImgs(b) {
  const { db, database, once } = C, ks = imgKeys(b).filter(k => !st.img[k]); if (!ks.length) return;
  await once(() => Promise.all(ks.map(k => db.get(db.ref(database, `newsimg/${k}`)).then(x => { st.img[k] = x.val() || ''; }).catch(() => {}))));
  refresh();
}
/** 刪掉沒有任何公告使用的照片（原圖和縮圖），不佔資料庫空間 */
async function dropImgs(ks) {
  const { db, database, once } = C, used = new Set(Object.values(st.list || {}).flatMap(x => imgKeys(x.b)));
  const up = {}; for (const k of ks) if (!used.has(k)) { up[`newsimg/${k}`] = null; up[`newsthumb/${k}`] = null; }
  if (Object.keys(up).length) await once(() => db.update(db.ref(database), up)).catch(() => {});
}
const IMG_TIP = 5;
/** 照片張數與雲端連結的提醒；超過建議張數變黃底 */
const tipHtml = b => { const n = imgKeys(b).length; return `<p id="ntip" class="ntip ${n > IMG_TIP ? 'over' : ''}">照片 ${n}/${IMG_TIP}，${n > IMG_TIP ? '太多了，請改貼雲端連結' : '超過請改貼雲端連結'}，並確認權限是「可檢視」</p>`; };
const FILE_MAX = 3 * 1024 * 1024, FILE_N = 5;
const regEd = () => C.edName(Number(String(REG_ROOT).slice(1)) || CUR_ED);
const lastRes = () => (st.hist.find(h => h.year >= 2026) || {}).edition || C.edName(CUR_ED);
const eds = () => [...new Set([regEd(), C.edName(CUR_ED), lastRes(), st.draft && st.draft.e])].filter(Boolean);
/** 屆數預設：報名與日期公告用報名中的那一屆，成績用最近有成績的一屆，其他用目前這一屆 */
const edOf = d => (d.c === '報名' || d.t === '交大盃日期公告' ? regEd() : d.c === '成績' ? lastRes() : C.edName(CUR_ED));
/** 選好標題就先帶入的內文：成績公告帶該屆名次，賽程公布與決賽籤表帶賽程網址（用 ?ed= 指定屆數，換屆後連結仍是那一屆） */
function autoBody(d) {
  if (d.own || !d.e) return '';
  if (d.t === '成績公告') return `恭喜所有得獎的選手與隊伍，也謝謝所有參賽者、裁判與工作人員！\n\n{{results:${d.e}}}`;
  if (d.t === '賽程公布' || d.t === '大專組決賽籤表公告') return `\n\n[${d.e}賽程](https://nctu-ttc.tw/live/?ed=${edNum(d.e)})`;
  return '';
}
/** 換類別、標題或屆數之後：帶入預設屆數；內文還沒動過就換成該標題的內文 */
function autoFill(d, wasAuto) {
  if (!d.eSet) d.e = edOf(d);
  if (!d.b.trim() || wasAuto) d.b = autoBody(d);
}

export async function newsLoad() {
  const { db, database, once } = C;
  const [n, h] = await once(() => Promise.all(['news', 'history'].map(p => db.get(db.ref(database, p)).then(x => x.val()).catch(() => null))));
  st.list = n || {}; st.hist = C.mergeHistory(h);
  C.render();
}
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const items = () => Object.entries(st.list || {}).map(([id, x]) => ({ id, ...x })).sort((a, b) => String(b.d).localeCompare(String(a.d)) || (b.ts || 0) - (a.ts || 0));
const ctx = () => ({ img: st.img, results: ed => resultsHtml(st.hist, ed, C.base) });

export function newsPanel() {
  const { icon, esc } = C;
  const head = `<div class="row phead" data-popen="newsOpen" role="button" tabindex="0" aria-expanded="${st.open}"><h2 style="margin:0">公告${st.list ? `（${items().length}）` : ''}</h2><span class="spacer"></span>${icon(st.open ? 'chevup' : 'chevdown')}</div>`;
  if (!st.open) return `<div class="panel">${head}</div>`;
  if (!st.list) return `<div class="panel">${head}<p class="muted">讀取中。</p></div>`;
  const d = st.draft;
  const tl = d ? TITLES[d.c] || [] : [];
  const editor = d ? `<div class="nedit"><div class="ngrid2">
      <label>日期<input type="date" data-nf="d" value="${esc(d.d)}"></label>
      <label>屆數<select data-nf="e">${eds().map(e => `<option ${e === d.e ? 'selected' : ''}>${esc(e)}</option>`).join('')}<option value="" ${d.e ? '' : 'selected'}>不標示</option></select></label>
      <label>類別<select data-nf="c">${[...new Set([...catList(items()), d.c])].map(c => `<option ${c === d.c ? 'selected' : ''}>${esc(c)}</option>`).join('')}<option value="+">新增標籤</option></select></label>
      <label class="wide">標題${tl.length ? `<select data-nf="tt"><option value="" ${d.t || d.own ? '' : 'selected'} disabled>選擇標題</option>${tl.map(t => `<option ${!d.own && t === d.t ? 'selected' : ''}>${esc(t)}</option>`).join('')}<option value="+" ${d.own ? 'selected' : ''}>自行輸入標題</option></select>` : ''}${d.own || !tl.length ? `<input data-nf="t" value="${esc(d.t)}" maxlength="80" aria-label="標題">` : ''}</label></div>
    <div class="row" style="gap:6px;margin:8px 0 6px"><button class="btn ghost sm" data-nbold title="粗體 Ctrl+B" aria-label="粗體"><b>B</b></button><button class="btn ghost sm" data-nlink title="連結：先選取要呈現的文字" aria-label="連結">${icon('link')}</button><label class="btn ghost sm" title="插入圖片，也可以直接貼上" aria-label="插入圖片">${icon('camera')}<input type="file" accept="image/*" hidden id="nimg"></label><label class="btn ghost sm" title="附加檔案，每個 3 MB 以內" aria-label="附加檔案">${icon('clip')}<input type="file" multiple hidden id="nfile"></label>
      <span class="spacer"></span><button class="btn ghost sm" data-ncancel>取消</button><button class="btn sm" data-nsave>${icon('check')}發布</button></div>
    ${tipHtml(d.b)}
    <div class="hgrid2"><textarea id="ntext" rows="16" maxlength="20000" placeholder="粉專貼文的內容可以直接貼上">${esc(d.b)}</textarea><div class="nprev nbody" id="nprev">${mdHtml(d.b, ctx())}</div></div>${d.files.length ? `<div class="nflist">${d.files.map((f, i) => `<span>${icon('clip')}${esc(f.n)}<small>${fileSize(f.z)}</small><button data-nfdel="${i}" title="移除" aria-label="移除 ${esc(f.n)}">${icon('close')}</button></span>`).join('')}</div>` : ''}</div>` : '';
  return `<div class="panel">${head}
    <div class="row" style="margin:10px 0;gap:8px"><a class="small" href="${C.base}news/" target="_blank" rel="noopener">看官網公告</a><span class="spacer"></span>
      <button class="btn sm" data-nnew>${icon('plus')}新增公告</button></div>
    ${editor}
    ${items().length ? `<table class="list"><tbody>${items().map(x => `<tr><td class="nowrap small">${esc(x.d)}</td><td class="nowrap"><span class="ncat2">${esc(catOf(x.c))}</span></td><td><a href="${C.base}news/?id=${encodeURIComponent(x.id)}" target="_blank" rel="noopener">${(e => (e ? `<span class="ned">${esc(e)}</span>` : ''))(splitBody(x.b).ed)}${esc(x.t)}</a></td>
      <td class="nowrap"><button class="btn ghost sm" data-nedit="${esc(x.id)}" title="修改" aria-label="修改">${icon('edit')}</button><button class="btn ghost sm" data-ndel="${esc(x.id)}" title="刪除" aria-label="刪除">${icon('trash')}</button></td></tr>`).join('')}</tbody></table>` : '<p class="muted">還沒有公告。</p>'}</div>`;
}

const $ = s => document.querySelector(s);
const refresh = () => { const p = $('#nprev'); if (p && st.draft) p.innerHTML = mdHtml(st.draft.b, ctx()); const t = $('#ntip'); if (t && st.draft) t.outerHTML = tipHtml(st.draft.b); };
function setText(v, a, b) { const ta = $('#ntext'); st.draft.b = v; ta.value = v; ta.focus(); if (a !== undefined) ta.setSelectionRange(a, b); refresh(); }
function bold() {
  const ta = $('#ntext'); if (!ta) return;
  const v = ta.value, a = ta.selectionStart, b = ta.selectionEnd, sel = v.slice(a, b);
  if (/^\*\*[\s\S]*\*\*$/.test(sel)) return setText(v.slice(0, a) + sel.slice(2, -2) + v.slice(b), a, b - 4);
  const out = `**${sel || '粗體'}**`; setText(v.slice(0, a) + out + v.slice(b), a + 2, a + out.length - 2);
}
function link() {
  const ta = $('#ntext'); if (!ta) return;
  const v = ta.value, a = ta.selectionStart, b = ta.selectionEnd, sel = v.slice(a, b).trim() || '連結';
  let u = (prompt(`「${sel}」要連到哪個網址？\n雲端連結請先確認權限是「可檢視」`, 'https://') || '').trim(); if (!u || u === 'https://') return;
  if (!/^https?:\/\//.test(u)) u = `https://${u}`;
  const out = `[${sel}](${u})`; setText(v.slice(0, a) + out + v.slice(b), a + out.length, a + out.length);
}
/** 圖片縮成最寬 1400 像素的 JPEG，存到 newsimg，內文插入 {{img:代號}} */
async function addImg(file) {
  const { db, database, once } = C;
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => createImageBitmap(file));
  let url = '';
  for (const [W, q] of [[1400, 0.8], [1100, 0.72], [800, 0.62]]) {
    const w = Math.min(W, bmp.width), h = Math.round(bmp.height * w / bmp.width), c = document.createElement('canvas'); c.width = w; c.height = h;
    c.getContext('2d').drawImage(bmp, 0, 0, w, h); url = c.toDataURL('image/jpeg', q); if (url.length < 600000) break;
  }
  if (url.length >= 800000) throw new Error('圖片太大');
  // 列表用的小縮圖另存，官網列表就不用載入原圖
  const tw = Math.min(360, bmp.width), tc = document.createElement('canvas'); tc.width = tw; tc.height = Math.round(bmp.height * tw / bmp.width);
  tc.getContext('2d').drawImage(bmp, 0, 0, tc.width, tc.height);
  const k = `n${Date.now().toString(36)}`;
  await once(() => db.update(db.ref(database), { [`newsimg/${k}`]: url, [`newsthumb/${k}`]: tc.toDataURL('image/jpeg', 0.7) }));
  st.img[k] = url; st.draft.imgs.push(k);
  const ta = $('#ntext'), v = ta.value, i = ta.selectionStart ?? v.length;
  const line = `${i > 0 && v[i - 1] !== '\n' ? '\n' : ''}{{img:${k}}}\n`;
  setText(v.slice(0, i) + line + v.slice(i), i + line.length, i + line.length);
}
const fail = e => C.toast(`${/permission/i.test(e.message || '') ? '資料庫規則尚未更新' : e.message}`);

/** 管理首頁的事件；處理了回傳 true */
export async function newsClick(t) {
  const d = t.dataset;
  if ('nnew' in d) { st.edit = 'new'; st.draft = { d: today(), c: '報名', t: '', b: '', e: regEd(), files: [], gone: [], imgs: [] }; C.render(); return true; }
  if (d.nedit) { const x = st.list[d.nedit]; st.edit = d.nedit; const y = splitBody(x.b), c = catOf(x.c); st.draft = { d: x.d || today(), c, t: x.t || '', b: y.text, e: y.ed, eSet: true, files: y.files, gone: [], own: !(TITLES[c] || []).includes(x.t), imgs: imgKeys(x.b) }; loadImgs(x.b); C.render(); return true; }
  if ('ncancel' in d) { const ks = st.draft.imgs; st.edit = null; st.draft = null; C.render(); dropImgs(ks); return true; }
  if (d.nfdel) { const f = st.draft.files.splice(Number(d.nfdel), 1)[0]; if (f && !f.data) st.draft.gone.push(f.k); C.render(); return true; }
  if ('nbold' in d) { bold(); return true; }
  if ('nlink' in d) { link(); return true; }
  if ('nsave' in d) {
    const x = st.draft; if (!x.t.trim()) { C.toast('請選擇或輸入標題'); return true; }
    const { db, database, once } = C;
    const v = { d: x.d || today(), c: x.c, t: x.t.trim().slice(0, 80), b: joinBody({ ed: x.e, files: x.files, text: x.b.slice(0, 19000) }), ts: Date.now() };
    try {
      // 檔案先存好才發布，公告不會連到還沒有的檔案
      for (const f of x.files.filter(o => o.data)) { try { await once(() => db.set(db.ref(database, `newsfile/${f.k}`), f.data)); delete f.data; } catch (e) { throw /permission/i.test(e.message || '') ? new Error('附件要先更新資料庫規則才能上傳') : e; } }
      let id = st.edit;
      if (id === 'new') { const r = await once(() => db.push(db.ref(database, 'news'), v)); id = r.key; } else await once(() => db.set(db.ref(database, `news/${id}`), v));
      for (const k of x.gone) await once(() => db.set(db.ref(database, `newsfile/${k}`), null)).catch(() => {});
      st.list[id] = v; dropImgs(x.imgs); st.edit = null; st.draft = null; C.toast('已發布到官網'); C.render();
    } catch (e) { fail(e); }
    return true;
  }
  if (d.ndel) {
    const x = st.list[d.ndel]; if (!x || !(await C.askDel('刪除這則公告？', x.t))) return true;
    const { db, database, once } = C;
    try { await once(() => db.set(db.ref(database, `news/${d.ndel}`), null)); for (const f of splitBody(x.b).files) await once(() => db.set(db.ref(database, `newsfile/${f.k}`), null)).catch(() => {}); delete st.list[d.ndel]; dropImgs(imgKeys(x.b)); C.render(); C.toast('已刪除'); } catch (e) { fail(e); }
    return true;
  }
  return false;
}
export function newsToggle(open) { st.open = open; if (open && !st.list) newsLoad(); }
export function newsInput(t) {
  if (!st.draft) return false;
  if (t.id === 'ntext') { st.draft.b = t.value; refresh(); return true; }
  const nf = t.dataset.nf, D = st.draft;
  if (['c', 'e', 'tt'].includes(nf) && !(nf === 'c' && t.value === '+')) {
    const wasAuto = D.b === autoBody(D);
    if (nf === 'c') { D.c = t.value; if (!D.own) D.t = ''; }
    if (nf === 'e') { D.e = t.value; D.eSet = true; }
    if (nf === 'tt') { if (t.value === '+') { D.own = true; D.t = ''; } else { D.own = false; D.t = t.value; } }
    autoFill(D, wasAuto); C.render();
    if (nf === 'tt' && D.own) { const i = $('[data-nf="t"]'); if (i) i.focus(); }
    return true;
  }
  if (t.dataset.nf === 'c' && t.value === '+') {
    const v = (prompt('新標籤名稱（10 個字以內）') || '').trim().slice(0, 10);
    if (v && v !== '+') { D.c = catOf(v); if (!D.own) D.t = ''; }
    C.render(); return true;
  }
  if (t.dataset.nf) { st.draft[t.dataset.nf] = t.value; return true; }
  return false;
}
export async function newsFile(t) {
  if (t.id === 'nfile') {
    for (const f of t.files) {
      if (st.draft.files.length >= FILE_N) { C.toast(`附件最多 ${FILE_N} 個`); break; }
      if (f.size > FILE_MAX) { C.toast(`${f.name} 超過 3 MB，請改貼雲端連結，權限設為「可檢視」`); continue; }
      const data = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(f); });
      st.draft.files.push({ k: `f${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, n: f.name.replace(/[{}|\n]/g, '_').slice(-80), z: f.size, data });
    }
    t.value = ''; C.render(); return true;
  }
  if (t.id !== 'nimg' || !t.files[0]) return false;
  try { await addImg(t.files[0]); } catch (e) { fail(e); }
  t.value = ''; return true;
}
document.addEventListener('keydown', ev => { if (ev.target.id === 'ntext' && (ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'b') { ev.preventDefault(); bold(); } });
document.addEventListener('paste', ev => {
  if (ev.target.id !== 'ntext') return;
  const f = [...((ev.clipboardData || {}).items || [])].find(i => i.type.startsWith('image/')); if (!f) return;
  ev.preventDefault(); addImg(f.getAsFile()).catch(fail);
});
