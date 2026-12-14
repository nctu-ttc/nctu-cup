// 管理首頁：官網本屆進度（公開日期、公開報名時段）與交通資訊。
// 公開設定存在 site/show/報名系統這一屆（d 日期、r 報名時段）；交通資訊存在 site/info；往年選手住宿存在 site/stay。
import { REG_ROOT, ROOT } from '../live/js/config.js';
import { defaultSettings } from '../reg/js/model.js';
import { mdHtml } from '../site/md.js';
import { STEPS, stageOf, INFO_DEFAULT } from '../site/site-data.js';

let C = null; // { db, database, once, render, toast, icon, esc, base, askDel }
const st = { sopen: false, stay: {}, sedit: null, open: false, iopen: false, reg: null, show: {}, meta: {}, info: null, draft: null };
export const siteInit = ctx => { C = ctx; };
const parse = v => { try { return typeof v === 'string' ? JSON.parse(v) : v || {}; } catch (e) { return {}; } };
const fail = e => C.toast(/permission/i.test(e.message || '') ? '資料庫規則尚未更新' : e.message);
const dt = s => String(s || '').replace('T', ' ').replace(/-/g, '/');

async function load() {
  const { db, database, once } = C, g = p => db.get(db.ref(database, p)).then(x => x.val()).catch(() => null);
  const [reg, show, meta, info, stay] = await once(() => Promise.all([g(`reg/${REG_ROOT}/settings`), g(`site/show/${REG_ROOT}`), g(`${ROOT}/pub/meta`), g('site/info'), g('site/stay')]));
  st.stay = stay || {};
  st.reg = { ...defaultSettings(), ...parse(reg) }; st.show = show || {}; st.meta = parse(meta); st.info = info || INFO_DEFAULT;
  C.render();
}

export function sitePanel() {
  const { icon, esc, base } = C;
  const head = `<div class="row phead" data-popen="siteOpen" role="button" tabindex="0" aria-expanded="${st.open}"><h2 style="margin:0">${icon('home')}官網本屆進度</h2><span class="spacer"></span>${icon(st.open ? 'chevup' : 'chevdown')}</div>`;
  if (!st.open) return `<div class="panel">${head}</div>`;
  if (!st.reg) return `<div class="panel">${head}<p class="muted">讀取中。</p></div>`;
  const r = st.reg, tl = r.timeline || {}, sg = stageOf({ meta: st.meta, reg: r, show: st.show, base }), cur = sg ? sg.n : 0;
  const tog = (k, ok) => (st.show[k] ? `<button class="btn ghost sm" data-sshow="${k}">取消公開</button>` : `<button class="btn sm" data-sshow="${k}" ${ok ? '' : 'disabled'}>${icon('check')}公開</button>`);
  const regLink = `<a class="small" href="${base}reg/admin.html" target="_blank" rel="noopener">報名管理</a>`;
  const rows = [
    [`${esc(r.edition)}　${esc((r.dates || []).filter(Boolean).map(dt).join('、'))}`, regLink, tog('d', (r.dates || []).some(Boolean))],
    [`${dt(tl.open)} 到 ${dt(tl.close)}`, regLink, tog('r', !!(tl.open && tl.close))],
    ['', '', '<span class="small muted">自動</span>'],
    ['', '', '<span class="small muted">自動</span>'],
    [st.meta.open ? '已公開' : '未公開', `<a class="small" href="${base}live/desk.html" target="_blank" rel="noopener">大會台</a>`, ''],
    ['', '', '<span class="small muted">自動</span>'],
    ['', '', '<span class="small muted">自動</span>'],
  ];
  return `<div class="panel">${head}
    ${sg ? `<p style="margin:10px 0 6px">官網目前顯示：<b>${esc(sg.h)}</b></p>` : ''}
    <ol class="ssteps">${STEPS.map((t, i) => `<li class="${i + 1 === cur ? 'on' : i + 1 < cur ? 'done' : ''}"><span class="sn">${i + 1}</span><b>${t}</b><span class="small">${rows[i][0]}</span><span class="spacer"></span>${rows[i][1]}${rows[i][2]}</li>`).join('')}</ol></div>`;
}

export function infoPanel() {
  const { icon, esc, base } = C;
  const head = `<div class="row phead" data-popen="infoOpen" role="button" tabindex="0" aria-expanded="${st.iopen}"><h2 style="margin:0">${icon('pin')}交通資訊</h2><span class="spacer"></span>${icon(st.iopen ? 'chevup' : 'chevdown')}</div>`;
  if (!st.iopen) return `<div class="panel">${head}</div>`;
  if (!st.info) return `<div class="panel">${head}<p class="muted">讀取中。</p></div>`;
  const d = st.draft || st.info;
  return `<div class="panel">${head}
    <div class="ngrid3"><label>場地<input data-if="name" value="${esc(d.name)}" maxlength="60"></label><label>地址<input data-if="addr" value="${esc(d.addr)}" maxlength="100"></label><label>地圖顯示位置<input data-if="map" value="${esc(d.map)}" maxlength="100"></label><label>Google 地圖網址<input data-if="url" value="${esc(d.url || '')}" maxlength="300"></label></div>
    <div class="row" style="margin:8px 0 6px;gap:6px"><a class="small" href="${base}info/" target="_blank" rel="noopener">看官網交通與住宿</a><span class="spacer"></span>${st.draft ? `<button class="btn ghost sm" data-icancel>取消</button><button class="btn sm" data-isave>${icon('check')}儲存</button>` : ''}</div>
    <div class="hgrid2"><textarea id="itext" rows="14" maxlength="10000">${esc(d.b)}</textarea><div class="nprev nbody" id="iprev">${mdHtml(d.b, {})}</div></div></div>`;
}

/** 往年選手住宿：名稱、Google 地圖連結、地址、誰住過、心得 */
export function stayPanel() {
  const { icon, esc, base } = C;
  const head = `<div class="row phead" data-popen="stayOpen" role="button" tabindex="0" aria-expanded="${st.sopen}"><h2 style="margin:0">${icon('home')}往年選手住宿</h2><span class="spacer"></span>${icon(st.sopen ? 'chevup' : 'chevdown')}</div>`;
  if (!st.sopen) return `<div class="panel">${head}</div>`;
  if (!st.reg) return `<div class="panel">${head}<p class="muted">讀取中。</p></div>`;
  const list = Object.entries(st.stay).sort((a, b) => (a[1].ts || 0) - (b[1].ts || 0)), e = st.sedit;
  const form = e ? `<div class="nedit"><div class="ngrid3">
      <label><span>住宿名稱<b class="req">*</b></span><input data-sf="n" value="${esc(e.n || '')}" maxlength="60"></label>
      <label>Google 地圖連結<input data-sf="u" value="${esc(e.u || '')}" maxlength="300" placeholder="https://maps.app.goo.gl/..."></label>
      <label>地址<input data-sf="a" value="${esc(e.a || '')}" maxlength="100"></label>
      <label>誰住過<input data-sf="r" value="${esc(e.r || '')}" maxlength="40" placeholder="第十三屆 北科、高科"></label></div>
    <label class="stcl">住宿心得<textarea data-sf="c" rows="3" maxlength="500">${esc(e.c || '')}</textarea></label>
    <div class="row" style="justify-content:flex-end;gap:6px;margin-top:8px"><button class="btn ghost sm" data-scancel>取消</button><button class="btn sm" data-ssave>${icon('check')}儲存</button></div></div>` : '';
  return `<div class="panel">${head}
    <div class="row" style="margin:10px 0;gap:6px"><a class="small" href="${base}info/" target="_blank" rel="noopener">看官網交通與住宿</a><span class="spacer"></span>${e ? '' : `<button class="btn sm" data-snew>${icon('plus')}新增住宿</button>`}</div>
    ${form}
    ${list.length ? `<div class="stlist">${list.map(([id, x]) => `<div class="stli"><div><b>${esc(x.n)}</b>${x.a ? `<div class="small muted">${esc(x.a)}</div>` : ''}${x.r ? `<div class="small muted">${esc(x.r)}</div>` : ''}</div><span class="spacer"></span>
      <button class="btn ghost sm" data-sedit="${id}" title="編輯" aria-label="編輯">${icon('edit')}</button><button class="btn ghost sm" data-sdel="${id}" title="刪除" aria-label="刪除">${icon('trash')}</button></div>`).join('')}</div>` : (e ? '' : '<p class="muted">還沒有往年選手住宿。</p>')}</div>`;
}

export function siteToggle(k, open) {
  if (k === 'stayOpen') st.sopen = open; else if (k === 'siteOpen') st.open = open; else if (k === 'infoOpen') st.iopen = open; else return;
  if (open && !st.reg) load();
}
export async function siteClick(t) {
  const d = t.dataset, { db, database, once } = C;
  if (d.sshow) {
    const v = !st.show[d.sshow];
    try { await once(() => db.set(db.ref(database, `site/show/${REG_ROOT}/${d.sshow}`), v)); st.show[d.sshow] = v; C.toast(v ? '已公開到官網' : '已取消公開'); C.render(); } catch (e) { fail(e); }
    return true;
  }
  if ('icancel' in d) { st.draft = null; C.render(); return true; }
  if ('snew' in d) { st.sedit = { id: null }; C.render(); const n = document.querySelector('[data-sf="n"]'); if (n) n.focus(); return true; }
  if (d.sedit) { st.sedit = { id: d.sedit, ...st.stay[d.sedit] }; C.render(); return true; }
  if ('scancel' in d) { st.sedit = null; C.render(); return true; }
  if ('ssave' in d) {
    const f = k => (document.querySelector(`[data-sf="${k}"]`) || {}).value || '';
    const v = { n: f('n').trim().slice(0, 60), u: f('u').trim().slice(0, 300), a: f('a').trim().slice(0, 100), r: f('r').trim().slice(0, 40), c: f('c').trim().slice(0, 500), ts: (st.sedit.id && st.stay[st.sedit.id].ts) || Date.now() };
    if (!v.n) { C.toast('請填住宿名稱'); return true; }
    if (v.u && !/^https:\/\//.test(v.u)) { C.toast('Google 地圖連結要以 https:// 開頭'); return true; }
    const id = st.sedit.id || `s${Date.now().toString(36)}`;
    try { await once(() => db.set(db.ref(database, `site/stay/${id}`), v)); st.stay[id] = v; st.sedit = null; C.toast('已儲存'); C.render(); } catch (e) { fail(e); }
    return true;
  }
  if (d.sdel) {
    const x = st.stay[d.sdel]; if (!x) return true;
    if (!(await C.askDel(`刪除往年選手住宿「${x.n}」？`, ''))) return true;
    try { await once(() => db.remove(db.ref(database, `site/stay/${d.sdel}`))); delete st.stay[d.sdel]; C.toast('已刪除'); C.render(); } catch (e) { fail(e); }
    return true;
  }
  if ('isave' in d) {
    const x = st.draft, v = { name: x.name.trim().slice(0, 60), addr: x.addr.trim().slice(0, 100), map: x.map.trim().slice(0, 100), url: String(x.url || '').trim().slice(0, 300), b: x.b.slice(0, 10000) };
    try { await once(() => db.set(db.ref(database, 'site/info'), v)); st.info = v; st.draft = null; C.toast('已儲存'); C.render(); } catch (e) { fail(e); }
    return true;
  }
  return false;
}
export function siteInput(t) {
  if (t.id !== 'itext' && !t.dataset.if) return false;
  const first = !st.draft;
  if (first) st.draft = { ...st.info };
  if (t.id === 'itext') { st.draft.b = t.value; const p = document.getElementById('iprev'); if (p) p.innerHTML = mdHtml(t.value, {}); } else st.draft[t.dataset.if] = t.value;
  // 第一次修改時才出現儲存按鈕：重畫後把游標放回原處
  if (first) { const pos = t.selectionStart, sel = t.id ? `#${t.id}` : `[data-if="${t.dataset.if}"]`; C.render(); const n = document.querySelector(sel); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) { /* 不支援 */ } } }
  return true;
}
