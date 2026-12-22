// 管理首頁：最新消息（官方網站 nctu-ttc.tw 首頁與最新消息頁）。只有管理員能新增、修改、刪除。
// 消息存在資料庫 news/代號：{ d 日期, c 類別, t 標題, b 內文, ts }；內文圖片存在 newsimg/代號。
import { mdHtml } from '../site/md.js';
import { catOf, catList, resultsHtml } from '../site/site-data.js';

let C = null; // { db, database, once, render, toast, icon, esc, askDel, base, hist }
const st = { open: false, list: null, img: {}, edit: null, draft: null, hist: [] };
export const newsInit = ctx => { C = ctx; };

export async function newsLoad() {
  const { db, database, once } = C;
  const [n, im, h] = await once(() => Promise.all(['news', 'newsimg', 'history'].map(p => db.get(db.ref(database, p)).then(x => x.val()).catch(() => null))));
  st.list = n || {}; st.img = im || {}; st.hist = C.mergeHistory(h);
  C.render();
}
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const items = () => Object.entries(st.list || {}).map(([id, x]) => ({ id, ...x })).sort((a, b) => String(b.d).localeCompare(String(a.d)) || (b.ts || 0) - (a.ts || 0));
const ctx = () => ({ img: st.img, results: ed => resultsHtml(st.hist, ed, C.base) });

export function newsPanel() {
  const { icon, esc } = C;
  const head = `<div class="row phead" data-popen="newsOpen" role="button" tabindex="0" aria-expanded="${st.open}"><h2 style="margin:0">最新消息${st.list ? `（${items().length}）` : ''}</h2><span class="spacer"></span>${icon(st.open ? 'chevup' : 'chevdown')}</div>`;
  if (!st.open) return `<div class="panel">${head}</div>`;
  if (!st.list) return `<div class="panel">${head}<p class="muted">讀取中。</p></div>`;
  const d = st.draft;
  const editor = d ? `<div class="nedit"><div class="ngrid2">
      <label>日期<input type="date" data-nf="d" value="${esc(d.d)}"></label>
      <label>類別<select data-nf="c">${[...new Set([...catList(items()), d.c])].map(c => `<option ${c === d.c ? 'selected' : ''}>${esc(c)}</option>`).join('')}<option value="+">新增標籤</option></select></label>
      <label class="wide">標題<input data-nf="t" value="${esc(d.t)}" maxlength="80"></label></div>
    <div class="row" style="gap:6px;margin:8px 0 6px"><button class="btn ghost sm" data-nbold title="粗體 Ctrl+B" aria-label="粗體"><b>B</b></button><button class="btn ghost sm" data-nlink title="連結：先選取要呈現的文字" aria-label="連結">${icon('link')}</button><label class="btn ghost sm" title="插入圖片，也可以直接貼上" aria-label="插入圖片">${icon('camera')}<input type="file" accept="image/*" hidden id="nimg"></label>
      <span class="spacer"></span><button class="btn ghost sm" data-ncancel>取消</button><button class="btn sm" data-nsave>${icon('check')}發布</button></div>
    <div class="hgrid2"><textarea id="ntext" rows="16" maxlength="20000" placeholder="粉專貼文的內容可以直接貼上">${esc(d.b)}</textarea><div class="nprev nbody" id="nprev">${mdHtml(d.b, ctx())}</div></div></div>` : '';
  const latest = st.hist.find(h => h.year >= 2026);
  return `<div class="panel">${head}
    <div class="row" style="margin:10px 0;gap:8px"><a class="small" href="${C.base}news/" target="_blank" rel="noopener">看官網最新消息</a><span class="spacer"></span>
      ${latest ? `<button class="btn ghost sm" data-nres="${esc(latest.edition)}">${icon('trophy')}建立${esc(latest.edition)}成績公告</button>` : ''}<button class="btn sm" data-nnew>${icon('plus')}新增消息</button></div>
    ${editor}
    ${items().length ? `<table class="list"><tbody>${items().map(x => `<tr><td class="nowrap small">${esc(x.d)}</td><td class="nowrap"><span class="ncat2">${esc(catOf(x.c))}</span></td><td><a href="${C.base}news/?id=${encodeURIComponent(x.id)}" target="_blank" rel="noopener">${esc(x.t)}</a></td>
      <td class="nowrap"><button class="btn ghost sm" data-nedit="${esc(x.id)}" title="修改" aria-label="修改">${icon('edit')}</button><button class="btn ghost sm" data-ndel="${esc(x.id)}" title="刪除" aria-label="刪除">${icon('trash')}</button></td></tr>`).join('')}</tbody></table>` : '<p class="muted">還沒有消息。</p>'}</div>`;
}

const $ = s => document.querySelector(s);
const refresh = () => { const p = $('#nprev'); if (p && st.draft) p.innerHTML = mdHtml(st.draft.b, ctx()); };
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
  let u = (prompt(`「${sel}」要連到哪個網址？`, 'https://') || '').trim(); if (!u || u === 'https://') return;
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
  st.img[k] = url;
  const ta = $('#ntext'), v = ta.value, i = ta.selectionStart ?? v.length;
  const line = `${i > 0 && v[i - 1] !== '\n' ? '\n' : ''}{{img:${k}}}\n`;
  setText(v.slice(0, i) + line + v.slice(i), i + line.length, i + line.length);
}
const fail = e => C.toast(`${/permission/i.test(e.message || '') ? '資料庫規則尚未更新' : e.message}`);

/** 管理首頁的事件；處理了回傳 true */
export async function newsClick(t) {
  const d = t.dataset;
  if ('nnew' in d) { st.edit = 'new'; st.draft = { d: today(), c: '其他', t: '', b: '' }; C.render(); return true; }
  if (d.nres) {
    st.edit = 'new';
    st.draft = { d: today(), c: '成績', t: `${d.nres}交大盃成績公告`, b: `恭喜所有得獎的選手與隊伍，也謝謝所有參賽者、裁判與工作人員！\n\n{{results:${d.nres}}}` };
    C.render(); return true;
  }
  if (d.nedit) { const x = st.list[d.nedit]; st.edit = d.nedit; st.draft = { d: x.d || today(), c: catOf(x.c), t: x.t || '', b: x.b || '' }; C.render(); return true; }
  if ('ncancel' in d) { st.edit = null; st.draft = null; C.render(); return true; }
  if ('nbold' in d) { bold(); return true; }
  if ('nlink' in d) { link(); return true; }
  if ('nsave' in d) {
    const x = st.draft; if (!x.t.trim()) { C.toast('請填標題'); return true; }
    const { db, database, once } = C;
    const v = { d: x.d || today(), c: x.c, t: x.t.trim().slice(0, 80), b: x.b.slice(0, 20000), ts: Date.now() };
    try {
      let id = st.edit;
      if (id === 'new') { const r = await once(() => db.push(db.ref(database, 'news'), v)); id = r.key; } else await once(() => db.set(db.ref(database, `news/${id}`), v));
      st.list[id] = v; st.edit = null; st.draft = null; C.toast('已發布到官網'); C.render();
    } catch (e) { fail(e); }
    return true;
  }
  if (d.ndel) {
    const x = st.list[d.ndel]; if (!x || !(await C.askDel('刪除這則消息？', x.t))) return true;
    const { db, database, once } = C;
    try { await once(() => db.set(db.ref(database, `news/${d.ndel}`), null)); delete st.list[d.ndel]; C.render(); C.toast('已刪除'); } catch (e) { fail(e); }
    return true;
  }
  return false;
}
export function newsToggle(open) { st.open = open; if (open && !st.list) newsLoad(); }
export function newsInput(t) {
  if (!st.draft) return false;
  if (t.id === 'ntext') { st.draft.b = t.value; refresh(); return true; }
  if (t.dataset.nf === 'c' && t.value === '+') {
    const v = (prompt('新標籤名稱（10 個字以內）') || '').trim().slice(0, 10);
    if (v && v !== '+') st.draft.c = catOf(v);
    C.render(); return true;
  }
  if (t.dataset.nf) { st.draft[t.dataset.nf] = t.value; return true; }
  return false;
}
export async function newsFile(t) {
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
