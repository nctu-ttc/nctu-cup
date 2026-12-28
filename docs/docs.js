// 文件頁：企劃書、競賽規程、秩序冊（Word，資料在 plan.js、內容在 papers.js），以及賽前要列印的文件（QR code 海報、生僻字表、空白球桌圖、場次與拆桌小紙條、決賽籤、領獎簽收表、繳費證明、裁判簽到表）
// 只有管理員能用；登入後，繳費證明與裁判簽到表的資料和大會台存在同一個資料庫
import { getState, subscribe, useHold } from '../live/js/store.js';
import { derive } from '../live/js/model.js';
import { sysNav, staffHead, toast, esc, icon } from '../live/js/ui.js';
import { FIREBASE, ROOT, REG_ROOT, ADMINS } from '../live/js/config.js';
import { docsView, docsClick, docsInput, docsAction, unitFees, applyDesk, useRemote, mergeStaff, cfg, usePrize } from '../live/js/docs.js';
import { unitFromTeam, looseKey } from '../js/schools.js';
import { emptyPlan, resolve, missing, dateIssues, carry, planView } from './plan.js';

const base = new URL('../', import.meta.url).href;
const $ = s => document.querySelector(s);
const unitsOf = s => unitFees(s, unitFromTeam, looseKey);

const gate = { ready: false, user: null, admin: false };
function render() {
  const s = getState();
  $('#top').innerHTML = `${staffHead('文件', esc(s.edition || ''), base)}<span class="spacer"></span><div class="top-actions">${gate.admin ? sysNav('docs', base) : ''}${gate.user ? `<div class="top-group"><a href="#" data-gsignout title="${esc(gate.user)}">登出</a></div>` : ''}</div>`;
  if (!gate.admin) {
    $('#main').innerHTML = !gate.ready ? '<div class="panel"><p class="muted">確認登入狀態中。</p></div>' : `<div class="login"><img src="${base}live/img/logo.png?v=2" alt=""><h2>文件</h2>
      ${gate.user ? `<p style="color:var(--red)">${esc(gate.user)} 沒有管理員權限，或權限已到期。</p><button class="btn ghost" data-gsignout>改用其他帳號</button>`
        : '<p>僅限管理員登入</p><button class="btn" data-gsignin>以 Google 帳號登入</button>'}</div>`;
    return;
  }
  if (!plan) { $('#main').innerHTML = '<div class="panel"><p class="muted">讀取中。</p></div>'; return; }
  const ev = ($('#docev') || {}).value, y = scrollY;
  $('#main').innerHTML = docsView(s, derive(s), { units: unitsOf(s), synced, paper: paperView(s) });
  if (ev && $('#docev')) $('#docev').value = ev;
  scrollTo(0, y);
}

// ---------------- 企劃書、競賽規程、秩序冊 ----------------
// 這一屆的編號跟著報名系統（企劃書、規程在報名前就要做，那時大會台還停在上一屆）
const N = Number(REG_ROOT.slice(1)), PLAN = `t${N}/desk/plan`;
let plan = null, prev = null, settings = null, tab = 'base', open = false, busy = '';
const cp = x => JSON.parse(JSON.stringify(x));
const ctx = () => resolve(plan, settings);
usePrize(() => (plan && ROOT === `t${N}` ? resolve(plan, settings).prize : null));
const isEmpty = p => !Object.values(p.v || {}).some(Boolean) && !p.exp.some(x => x.p);
function paperView(s) {
  const c = ctx(), miss = missing(c), warn = dateIssues(c), ready = ROOT === `t${N}` && s.events.length > 0;
  const n = k => miss.filter(x => x.docs.includes(k)).length;
  const row = (k, ic, title, ok = true) => `<div class="docrow">${icon(ic)}<b>${title}</b><span class="spacer"></span>${!ok ? '<span class="small muted">匯入籤表後產生</span>' : `${n(k) ? `<button class="needn" data-pneed="${k}">尚缺 ${n(k)} 項</button>` : ''}<button class="btn sm" data-paper="${k}" ${busy ? 'disabled' : ''}>${icon('download')}${busy === k ? '產生中' : 'Word'}</button>`}</div>`;
  const form = `<div class="panel docs"><div class="row"><div class="row phead" data-pform role="button" tabindex="0" aria-expanded="${open}" style="flex:1;gap:8px"><h2 style="margin:0">文件資料</h2><span class="small muted">${esc(c.ed)}</span>${icon(open ? 'chevup' : 'chevdown')}</div>${isEmpty(plan) ? `<button class="btn ghost sm" data-pcarry>${icon('download')}帶入上屆</button>` : ''}</div>
    ${open ? `${warn.length ? `<div class="alertbox" style="margin:8px 0">${warn.map(esc).join('<br>')}</div>` : ''}<div class="pform">${planView(c, tab)}</div>` : ''}</div>`;
  return { prep: `${form}<div class="panel docs dlist">${row('p', 'clipboard', '企劃書')}${row('r', 'list', '競賽規程')}</div>`, week: `<div class="panel docs dlist">${row('b', 'book', '秩序冊', ready)}</div>` };
}
let planT = null, planBad = false;
function savePlan() {
  // 沒讀到原本的資料就不能存，否則會蓋掉別人填好的內容
  if (planBad) { toast('沒有讀到文件資料，請重新整理'); return; }
  clearTimeout(planT);
  planT = setTimeout(() => once(() => fb.db.set(fb.db.ref(fb.database, PLAN), JSON.stringify(plan))).catch(err => toast(/permission/i.test(err.message || '') ? '無法儲存：沒有權限' : `儲存失敗：${err.message}`)), 700);
}
async function loadPlan() {
  const { db, database } = await sdk(), get = p => db.get(db.ref(database, p)).then(x => parse(x.val())).catch(() => null);
  const [a, b, st] = await once(() => Promise.all([db.get(db.ref(database, PLAN)).then(x => parse(x.val())), get(`t${N - 1}/desk/plan`), get(`reg/${REG_ROOT}/settings`)]));
  plan = { ...emptyPlan(), ...(a || {}) }; prev = b; settings = st;
}
const useCarry = p => { if (!p || !p.v || !Array.isArray(p.exp)) { toast('這不是文件資料檔'); return; } plan = carry(p); open = true; savePlan(); render(); toast('已帶入'); };
const pickCarry = () => { const i = document.createElement('input'); i.type = 'file'; i.accept = '.json'; i.hidden = true; document.body.append(i); i.onchange = async () => { i.remove(); try { useCarry(JSON.parse(await i.files[0].text())); } catch (e) { toast('讀不到這個檔案'); } }; i.click(); };
const loadZip = () => (globalThis.JSZip ? Promise.resolve() : new Promise((ok, no) => { const el = document.createElement('script'); el.src = `${base}vendor/jszip-3.10.1.min.js`; el.onload = ok; el.onerror = () => no(new Error('載入失敗')); document.head.append(el); }));
async function exportPaper(k) {
  busy = k; render();
  try {
    const s = getState(), c = ctx(), P = await import('./papers.js'); await loadZip();
    let blob;
    if (k === 'b') {
      const { db, database } = await sdk(), get = p => db.get(db.ref(database, `reg/${REG_ROOT}/${p}`)).then(x => x.val()).catch(() => null);
      const [pub, priv] = await once(() => Promise.all([get('pub'), get('priv')]));
      blob = await P.programme(c, s, derive(s), P.regPeople(pub, priv));
    } else blob = await (k === 'p' ? P.proposal(c) : P.rules(c));
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = `${c.title}${k === 'p' ? '企劃書' : k === 'r' ? '競賽規程' : '秩序冊'}.docx`; document.body.append(a); a.click(); a.remove();
  } catch (err) { toast(`失敗：${err.message}`); }
  busy = ''; render();
}
/** 上屆參賽的大專學校：由上屆公開的籤表算出來 */
async function prevSchools() {
  const { db, database } = await sdk();
  const evs = parse(await once(() => db.get(db.ref(database, `t${N - 1}/pub/events`)).then(x => x.val()))) || [];
  const m = new Map(), add = u => { if (u) m.set(looseKey(u), m.get(looseKey(u)) || u); };
  evs.filter(e => e.name !== '社團').forEach(e => (e.groups ? e.groups.flatMap(g => g.teams || []).filter(Boolean).forEach(t => add(unitFromTeam(t))) : Object.values(e.byPos || {}).forEach(x => { if (x && x.name) add(String(x.school || '').split(/[\/／]/)[0]); })));
  if (!m.size) { toast('上屆沒有籤表'); return; }
  plan.v.schools = [...m.values()].sort((a, b) => a.localeCompare(b, 'zh-Hant')).join('、'); savePlan(); render(); toast(`${m.size} 校`);
}
const num = v => { const n = String(v).replace(/[^\d.]/g, ''); return n === '' ? '' : Number(n); };
/** 文件資料的輸入框 */
function planInput(t) {
  const d = t.dataset;
  if (d.pv) { const v = t.value.trim(); if (v && v !== ctx().auto[d.pv]) plan.v[d.pv] = v; else delete plan.v[d.pv]; } else if (d.pexp) { const [i, k] = d.pexp.split('|'); plan.exp[i][k] = k === 'n' || k === 'u' ? t.value.trim() : num(t.value); } else if (d.pinc) { const [i, k] = d.pinc.split('|'); plan.inc[i][k] = num(t.value); } else if (d.pprize) { const [g, i] = d.pprize.split('|'); plan.prize = cp(plan.prize); plan.prize[g][i] = num(t.value) || 0; } else return false;
  savePlan(); return true;
}
function planClick(d) {
  if ('pform' in d) open = !open; else if (d.ptab) tab = d.ptab;
  else if (d.pneed) { const x = missing(ctx()).find(y => y.docs.includes(d.pneed)); open = true; if (x) tab = x.tab; render(); const el = document.querySelector('.pform .need, .pform .nu:placeholder-shown') || $('.pform'); el.scrollIntoView({ block: 'center' }); if (el.focus) el.focus({ preventScroll: true }); return true; } else if ('pexpadd' in d) { plan.exp.push({ n: '', u: '', p: '', q: '', d: '' }); savePlan(); } else if (d.pexpdel) { plan.exp.splice(Number(d.pexpdel), 1); savePlan(); } else if ('pcarry' in d) { if (prev) useCarry(prev); else pickCarry(); return true; } else if ('pschools' in d) { prevSchools().catch(e => toast(`失敗：${e.message}`)); return true; } else if (d.paper) { exportPaper(d.paper); return true; } else return false;
  render(); return true;
}

// 管理員登入後：讀大會台的停車證、繳費證明、裁判名單與文件設定（desk/docs），之後修改寫回資料庫（只在讀寫時連線）
const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
let fb = null, synced = false;
async function sdk() {
  if (fb) return fb;
  const [{ initializeApp, getApps }, db, au] = await Promise.all([import(`${SDK}firebase-app.js`), import(`${SDK}firebase-database.js`), import(`${SDK}firebase-auth.js`)]);
  const app = getApps().find(a => a.name === 'docs') || initializeApp(FIREBASE, 'docs');
  const database = db.getDatabase(app); db.goOffline(database);
  fb = { db, au, auth: au.getAuth(app), database };
  return fb;
}
const once = async fn => { const { db, database } = await sdk(); db.goOnline(database); try { return await fn(); } finally { db.goOffline(database); } };
const parse = v => { try { return typeof v === 'string' ? JSON.parse(v) : v || null; } catch (e) { return null; } };
let saveTimer = null;
const saver = c => { clearTimeout(saveTimer); saveTimer = setTimeout(() => once(() => fb.db.update(fb.db.ref(fb.database, `${ROOT}/desk`), { docs: JSON.stringify(c) })).catch(err => toast(/permission/i.test(err.message || '') ? '無法儲存：成績鎖定中或沒有權限' : `儲存失敗：${err.message}`)), 800); };
async function sync(s) {
  const { db, database } = await sdk();
  const get = p => db.get(db.ref(database, `${ROOT}/${p}`)).then(x => parse(x.val()));
  const [parking, receipt, staff, org, docs, hev, hsched] = await once(() => Promise.all(['parking', 'desk/receipt', 'desk/staff', 'desk/staffOrg', 'desk/docs', 'desk/events', 'desk/sched'].map(p => (p === 'desk/events' || p === 'desk/sched' ? db.get(db.ref(database, `${ROOT}/${p}`)).then(x => x.val()) : get(p)))));
  // 賽程還沒公開時，籤表與時間表只在管理員區
  if (hev != null || hsched != null) { useHold(hev, hsched); s = getState(); }
  useRemote(docs, saver);
  const n = applyDesk(unitsOf(s), parking || {}, receipt || {}, looseKey);
  const m = mergeStaff(staff || [], org || {});
  if (!docs) saver(cfg());
  synced = true;
  return { n, m };
}
async function login(s, quiet) {
  const { au, auth } = await sdk();
  if (!auth.currentUser) { if (quiet) return; await au.signInWithPopup(auth, new au.GoogleAuthProvider()); }
  const r = await sync(s);
  if (!quiet) toast(`已帶入：要繳費證明 ${r.n} 個單位${r.m ? `，裁判 ${r.m} 位` : ''}`);
  render();
}

document.addEventListener('click', async ev => {
  const g = ev.target.closest('[data-gsignin],[data-gsignout]');
  if (g) {
    ev.preventDefault(); const { au, auth } = await sdk();
    if ('gsignin' in g.dataset) au.signInWithPopup(auth, new au.GoogleAuthProvider()).catch(err => toast(`登入失敗：${err.message}`));
    else au.signOut(auth);
    return;
  }
  const pt = ev.target.closest('[data-pform],[data-ptab],[data-pneed],[data-pexpadd],[data-pexpdel],[data-pcarry],[data-pschools],[data-paper]');
  if (pt) { planClick(pt.dataset); return; }
  const t = ev.target.closest('[data-doc],[data-rcload],[data-shadd],[data-shdel],[data-rfparse],[data-rfdel],[data-docsec],[data-rcall]'); if (!t) return;
  const s = getState(), d = t.dataset;
  if (d.doc) { docsClick(d, s, derive(s), { units: unitsOf(s) }); return; }
  if ('rcload' in d) {
    try { await login(s, false); } catch (err) { toast(/permission/i.test(err.message || '') ? '這個帳號沒有管理員權限' : `帶入失敗：${err.message}`); }
    return;
  }
  if (docsAction(d)) render();
});
// 重畫後游標回到原本的格子（按 Tab 跳下一格時不會跑掉）
const refocus = fn => { setTimeout(() => { const a = document.activeElement, k = a && ['pv', 'pexp', 'pinc', 'pprize'].find(x => a.dataset && a.dataset[x]), v = k && a.dataset[k]; fn(); if (k) { const el = document.querySelector(`[data-${k}="${CSS.escape(v)}"]`); if (el) { el.focus({ preventScroll: true }); if (el.select) el.select(); } } }); };
const onInput = ev => { if (planInput(ev.target)) { if (ev.type === 'change') refocus(render); return; } const r = docsInput(ev.target); if (r) render(); };
document.addEventListener('change', onInput);
document.addEventListener('input', ev => { if (!Object.keys(ev.target.dataset).some(k => /^p(v|exp|inc|prize)$/.test(k)) && ev.target.matches('input:not([type=checkbox]):not([type=number]), textarea:not([data-rfpaste])')) docsInput(ev.target); });
subscribe(() => { const a = document.activeElement; if (!a || !/INPUT|SELECT|TEXTAREA/.test(a.tagName)) render(); });
render();
// 登入狀態：管理員才顯示文件，並自動同步大會台的資料
const akey = e => String(e || '').toLowerCase().replace(/\./g, ',');
sdk().then(({ au, auth, db, database }) => au.onAuthStateChanged(auth, async u => {
  gate.ready = true; gate.user = u ? u.email : null; gate.admin = !!u && ADMINS.includes(u.email);
  if (u && !gate.admin) { try { const v = (await once(() => db.get(db.ref(database, `admins/${akey(u.email)}`)))).val(); gate.admin = !!v && v.until > Date.now(); } catch (e) { /* 沒有權限 */ } }
  if (gate.admin && !plan) { try { await loadPlan(); } catch (e) { plan = emptyPlan(); planBad = true; } }
  render();
  if (gate.admin && !synced) login(getState(), true).catch(() => {});
})).catch(() => { gate.ready = true; render(); });
