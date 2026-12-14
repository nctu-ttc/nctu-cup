// 管理首頁：官網本屆進度（公開日期、公開報名時段）與交通資訊。
// 公開設定存在 site/show/報名系統這一屆（d 日期、r 報名時段）；交通資訊存在 site/info。
import { REG_ROOT, ROOT } from '../live/js/config.js';
import { defaultSettings } from '../reg/js/model.js';
import { mdHtml } from '../site/md.js';
import { STEPS, stageOf, INFO_DEFAULT } from '../site/site-data.js';

let C = null; // { db, database, once, render, toast, icon, esc, base }
const st = { open: false, iopen: false, reg: null, show: {}, meta: {}, info: null, draft: null };
export const siteInit = ctx => { C = ctx; };
const parse = v => { try { return typeof v === 'string' ? JSON.parse(v) : v || {}; } catch (e) { return {}; } };
const fail = e => C.toast(/permission/i.test(e.message || '') ? '資料庫規則尚未更新' : e.message);
const dt = s => String(s || '').replace('T', ' ').replace(/-/g, '/');

async function load() {
  const { db, database, once } = C, g = p => db.get(db.ref(database, p)).then(x => x.val()).catch(() => null);
  const [reg, show, meta, info] = await once(() => Promise.all([g(`reg/${REG_ROOT}/settings`), g(`site/show/${REG_ROOT}`), g(`${ROOT}/pub/meta`), g('site/info')]));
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
    <div class="row" style="margin:8px 0 6px;gap:6px"><a class="small" href="${base}info/" target="_blank" rel="noopener">看官網交通資訊</a><span class="spacer"></span>${st.draft ? `<button class="btn ghost sm" data-icancel>取消</button><button class="btn sm" data-isave>${icon('check')}儲存</button>` : ''}</div>
    <div class="hgrid2"><textarea id="itext" rows="14" maxlength="10000">${esc(d.b)}</textarea><div class="nprev nbody" id="iprev">${mdHtml(d.b, {})}</div></div></div>`;
}

export function siteToggle(k, open) {
  if (k === 'siteOpen') st.open = open; else if (k === 'infoOpen') st.iopen = open; else return;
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
