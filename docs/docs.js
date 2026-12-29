// 文件頁：企劃書、競賽規程、秩序冊（Word，資料在 plan.js、內容在 papers.js），以及賽前要列印的文件（QR code 海報、生僻字表、空白球桌圖、場次與拆桌小紙條、決賽籤、領獎簽收表、繳費證明、裁判簽到表）
// 只有管理員能用；登入後，繳費證明與裁判簽到表的資料和大會台存在同一個資料庫
import { getState, subscribe, useHold } from '../live/js/store.js';
import { derive } from '../live/js/model.js';
import { sysNav, staffHead, toast, esc, icon } from '../live/js/ui.js';
import { FIREBASE, ROOT, REG_ROOT, ADMINS } from '../live/js/config.js';
import { setSpec, docsForms, docsClick, docsInput, docsAction, unitFees, applyDesk, useRemote, mergeStaff, cfg, usePrize } from '../live/js/docs.js';
import { rareListOf } from '../live/js/rare.js';
import { signinWord } from '../live/js/units.js';
import { timelineView, listRows, setting, ALL, WAYS } from './timeline.js';
import { todoList, rough, mdw, crewOf, crewForm, crewSeed, crewInit, whoSelect } from '../prep/tasks.js';
import { unitFromTeam, looseKey } from '../js/schools.js';
import { defaultSettings } from '../reg/js/model.js';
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
  $('#main').innerHTML = pageView(s);
  if (ev && $('#docev')) $('#docev').value = ev;
  scrollTo(0, y);
}

// ---------------- 企劃書、競賽規程、秩序冊 ----------------
// 這一屆的編號跟著報名系統（企劃書、規程在報名前就要做，那時大會台還停在上一屆）
const N = Number(REG_ROOT.slice(1)), PLAN = `t${N}/desk/plan`;
let plan = null, prev = null, settings = null, tab = 'base', view = 'time', busy = '', parkOpen = false;
let prt = {}, prevPrt = {}, desk = {}; // 影印設定（這一屆、上一屆）、大會台的停車證與點單權限
const cp = x => JSON.parse(JSON.stringify(x));
let crewRaw = {}, todo = {}, prevTodo = {}, flt = { w: '', by: '', todo: false }; // 幹部名單（和交接同一份）、籌備時程、時間軸的篩選
const crew = () => crewOf(crewRaw), names = r => crew().filter(x => x.r.startsWith(r)).map(x => x.n).filter(Boolean).join('、');
const tasks = () => todoList({ ...defaultSettings(), ...(settings || {}) }, todo, prevTodo);
/** 企劃書的籌備時程、籌備委員：跟著籌備時程頁與幹部名單 */
const ctx = () => { const d = Object.fromEntries(tasks().map(t => [t.id, t.date])); return resolve(plan, settings, { crew: names, time: { s_book: rough(d.book), s_ann: rough(d.ann), s_apply: rough(d.apply), s_rule: rough(d.pubrule), s_result: mdw(d.result), s_report: mdw(d.report) } }); };
/** 選的是人名時，也算進他擔任的職位 */
const isBy = (v, who) => v === who || crew().some(x => (x.r === v && x.n.split(/[、,，\s]+/).includes(who)) || (x.r === who && x.n.split(/[、,，\s]+/).includes(v)));
usePrize(() => (plan && ROOT === `t${N}` ? ctx().prize : null));
const isEmpty = p => !Object.values(p.v || {}).some(Boolean) && !p.exp.some(x => x.p);
// 填資料的分頁：前四個是文件資料，後兩個跟著大會台的籤表
const TABS = [['base', '基本'], ['staff', '人員'], ['who', '負責人'], ['money', '經費'], ['rc', '繳費證明'], ['ref', '裁判簽到']];
function pageView(s) {
  const c = ctx(), miss = missing(c), D = derive(s), units = unitsOf(s), forms = docsForms(s, D, { units, synced });
  const steps = [['填資料', '填一次，每份文件一起帶入'], ['下載', ''], ['檢查', '印前核對，並和往年比較'], ['印好打勾', '']];
  const top = `<div class="dtop"><div class="pills"><button class="${view === 'time' ? 'on' : ''}" data-dview="time">時間軸</button><button class="${view === 'fill' ? 'on' : ''}" data-dview="fill">填資料${miss.length ? `<span class="n">${miss.length}</span>` : ''}</button></div><span class="edtag">${esc(c.ed)}</span></div>`;
  if (view === 'fill') {
    const warn = dateIssues(c), own = !['rc', 'ref'].includes(tab), n = k => miss.filter(x => x.tab === k).length;
    return `${top}<div class="dfill"><nav>${TABS.map(([k, l]) => `<button class="${k === tab ? 'on' : ''}" data-ptab="${k}">${l}${n(k) ? `<span class="n">${n(k)}</span>` : ''}</button>`).join('')}</nav><div class="docs pform">
      ${own && isEmpty(plan) ? `<div class="row"><span class="spacer"></span><button class="btn ghost sm" data-pcarry>${icon('download')}帶入上屆</button></div>` : ''}${own && warn.length ? `<div class="alertbox">${warn.map(esc).join('<br>')}</div>` : ''}${tab === 'who' ? whoView() : own ? planView(c, tab) : forms[tab]}</div></div>`;
  }
  const evs = ['男團', '女團', '社團', '男單', '女單', '男雙', '女雙'].filter(e => D.events.some(y => y.name === e)), draw = evs.length > 0, wait = '匯入籤表後產生';
  const ms = D.events.reduce((a, e) => a + e.matches.length, 0), teams = D.events.filter(e => e.team).reduce((a, e) => a + e.groups.reduce((b, g) => b + g.teams.filter(Boolean).length, 0), 0);
  const has = { book: ROOT === `t${N}` && draw, rcpt: !draw ? wait : forms.on ? true : { go: 'rc' }, sign: draw || wait, lu: teams ? true : wait, rare: draw || wait, slips: draw || wait, chart: draw || wait, time: ((s.sched || {}).slots || []).length ? true : '匯入時間表後產生', lots: D.events.some(e => e.team && e.final && e.final.size) || '決賽籤表規劃好後產生', ref: forms.refs ? true : { go: 'ref' } };
  const people = [...new Set(crew().flatMap(x => [x.r, ...x.n.split(/[、,，\s]+/)]).filter(Boolean))];
  const bar = `<div class="dflt"><div class="pills">${[['', '全部'], ...WAYS.map(w => [w, w])].map(([k, l]) => `<button class="${flt.w === k ? 'on' : ''}" data-fw="${k}">${l}</button>`).join('')}</div>${people.length ? `<select data-fby aria-label="負責人"><option value="">全部負責人</option>${people.map(n => `<option ${n === flt.by ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>` : ''}<label><input type="checkbox" data-ftodo ${flt.todo ? 'checked' : ''}>未完成</label></div>`;
  return `${top}<ol class="dsteps">${steps.map(([a, b]) => `<li><b>${a}</b>${b ? `<span>${b}</span>` : ''}</li>`).join('')}</ol>${bar}${timelineView({ c, flt: { ...flt, is: isBy }, who: (v, at) => whoSelect(crew(), v, at, '', esc), ruleDay: (tasks().find(t => t.id === 'pubrule') || {}).date, prt, prevPrt, pages: pagesOf(s, D, forms, ms, teams), has, miss: k => miss.filter(x => x.docs.includes(k)).length, busy, evs, parks: ROOT === `t${N}` ? Object.values(desk.parking || {}).reduce((a, x) => a + (Number(x) || 0), 0) : 0, parkOpen, other: draw && ROOT !== `t${N}` ? s.edition || '上一屆' : '' })}`;
}
/** 填資料的「負責人」：幹部名單，以及每份文件由誰負責（時間軸上也可以改） */
function whoView() {
  return `<h3>幹部</h3>${crewForm(crew(), esc, icon)}<h3>每份文件</h3><div class="wlist">${ALL.map(it => `<label><span>${esc(it.name)}${it.note ? `<i>${it.note}</i>` : ''}</span>${whoSelect(crew(), setting(it, prt, prevPrt).by, `data-pk="${it.id}|by"`, '', esc)}</label>`).join('')}</div>`;
}
/** 每份幾張 */
function pagesOf(s, D, forms, ms, teams) {
  const up = (n, k) => (n ? Math.max(1, Math.ceil(n / k)) : 0);
  return { rcpt: up(forms.on, 6), stu: 1, lu: teams, rare: D.events.length ? Math.max(1, up(rareListOf(D).length, 25)) : 0, blank: 1, split: 1, slips: up(ms, 32), lots: 1, award: 1, qr: 1, chart: P ? P.chartPages(D, false).length : 0, time: 1, num: s.tables || 24, signw: P ? P.signCount('白') : 0, signy: P ? P.signCount('黃') : 0, ref: 1 };
}
let P = null; // prints.js：第一次畫面出來後才載入
import('./prints.js').then(m => { P = m; if (plan && gate.admin) render(); });

/** 時間軸上的列印按鈕 */
async function doPrint(k) {
  const it = ALL.find(x => x.id === k), v = it ? setting(it, prt, prevPrt) : null, size = v && v.size; setSpec(v && it.sizes.length ? { color: v.color, size: v.size, native: k === 'chart' || k === 'time' } : null);
  const s = getState(), D = derive(s), ed = ctx().ed, old = { rcpt: 'rcpt', rare: 'rare', blank: 'blank', split: 'split', slips: 'slips', lots: 'lots', award: 'award', qr: 'qr', ref: 'refsign' }[k];
  if (old) { docsClick({ doc: old }, s, D, { units: unitsOf(s) }); return; }
  if (!P) P = await import('./prints.js');
  if (k === 'stu') P.studentCards(s, ed); else if (k === 'lu') await P.lineupSheets(D, desk.teamacl); else if (k === 'chart') P.charts(s, D, size); else if (k === 'time') P.timeSheet(s, size);
  else if (k === 'num') P.tableNumbers(s); else if (k === 'signw') P.signs(ed, '白'); else if (k === 'signy') P.signs(ed, '黃');
  else if (k === 'list') { const u = unitsOf(s), f = docsForms(s, D, { units: u, synced }); P.printList(ed, listRows({ prt, prevPrt, flt: { ...flt, is: isBy }, pages: pagesOf(s, D, f, D.events.reduce((a, e) => a + e.matches.length, 0), D.events.filter(e => e.team).reduce((a, e) => a + e.groups.reduce((b, g) => b + g.teams.filter(Boolean).length, 0), 0)) })); } else if (k === 'sign') {
    await loadZip(); const a = document.createElement('a'); a.href = URL.createObjectURL(await signinWord({ ...s, parking: desk.parking || {}, receipt: desk.receipt || {} })); a.download = `${s.edition || ''}交大盃簽到單.docx`; document.body.append(a); a.click(); a.remove();
  }
}
/** 份數、影印方式、負責人、打勾：一次只寫一份文件，幾個人同時改也不會互相蓋掉 */
function savePrt(id, k, v) {
  const before = prt[id]; prt[id] = { ...(before || {}), [k]: v };
  once(() => fb.db.set(fb.db.ref(fb.database, `t${N}/desk/prt/${id}/${k}`), v)).catch(err => { prt[id] = before; if (!before) delete prt[id]; render(); toast(/permission/i.test(err.message || '') ? '無法儲存：沒有權限' : `儲存失敗：${err.message}`); });
}

// 文件資料只寫自己改過的欄位：先讀最新的，再把改過的放上去
let planT = null, planBad = false; const dirty = new Set();
const put = (to, from, keys) => { keys.forEach(k => { if (k === '*') Object.assign(to, cp(from)); else if (k.startsWith('v.')) { const f = k.slice(2); if (from.v[f] == null) delete to.v[f]; else to.v[f] = from.v[f]; } else to[k] = cp(from[k]); }); return to; };
function savePlan(...keys) {
  // 沒讀到原本的資料就不能存，否則會蓋掉別人填好的內容
  if (planBad) { toast('沒有讀到文件資料，請重新整理'); return; }
  keys.forEach(k => dirty.add(k)); clearTimeout(planT);
  planT = setTimeout(async () => {
    const mine = [...dirty]; dirty.clear();
    try {
      const next = await once(async () => { const r = fb.db.ref(fb.database, PLAN), cur = parse((await fb.db.get(r)).val()); const n = put({ ...emptyPlan(), ...(cur || {}) }, plan, mine); await fb.db.set(r, JSON.stringify(n)); return n; });
      plan = put(cp(next), plan, dirty);
    } catch (err) { mine.forEach(k => dirty.add(k)); toast(/permission/i.test(err.message || '') ? '無法儲存：沒有權限' : `儲存失敗：${err.message}`); }
  }, 700);
}
async function loadPlan() {
  const { db, database } = await sdk(), get = p => db.get(db.ref(database, p)).then(x => parse(x.val())).catch(() => null);
  const [a, b, st, p1, p0, cr, t1, t0] = await once(() => Promise.all([db.get(db.ref(database, PLAN)).then(x => parse(x.val())), get(`t${N - 1}/desk/plan`), get(`reg/${REG_ROOT}/settings`), get(`t${N}/desk/prt`), get(`t${N - 1}/desk/prt`), db.get(db.ref(database, `handover/e${N}`)).then(x => x.val() || {}, () => null), get(`t${N}/desk/todo`), get(`t${N - 1}/desk/todo`)]));
  crewRaw = crewInit(cr, cr && (up => crewSave(up))); todo = t1 || {}; prevTodo = t0 || {};
  prt = p1 || {}; prevPrt = p0 || {};
  plan = { ...emptyPlan(), ...(a || {}) }; prev = b; settings = st;
}
const useCarry = p => { if (!p || !p.v || !Array.isArray(p.exp)) { toast('這不是文件資料檔'); return; } plan = carry(p); view = 'fill'; tab = 'base'; savePlan('*'); render(); toast('已帶入'); };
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
  plan.v.schools = [...m.values()].sort((a, b) => a.localeCompare(b, 'zh-Hant')).join('、'); savePlan('v.schools'); render(); toast(`${m.size} 校`);
}
const num = v => { const n = String(v).replace(/[^\d.]/g, ''); return n === '' ? '' : Number(n); };
const crewSave = up => once(() => fb.db.update(fb.db.ref(fb.database, `handover/e${N}`), up)).catch(e => toast(`儲存失敗：${e.message}`));
/** 文件資料的輸入框 */
function planInput(t) {
  const d = t.dataset;
  if (d.crew) { const [id, k] = d.crew.split('|'), v = t.value.trim(); if (k === 'r' && !v) return true; crewRaw[id] = { ...crewRaw[id], [k]: v }; crewSave({ [`${id}/${k}`]: v || null }); return true; }
  if ('fby' in d) { flt.by = t.value; return true; }
  if ('ftodo' in d) { flt.todo = t.checked; return true; }
  if (d.pk) { const [id, k] = d.pk.split('|'); if (k === 'ok' && t.checked && id !== 'park' && !(prt[id] || {}).chk) toast('還沒檢查，請核對內容並和往年比較'); savePrt(id, k, k === 'ok' || k === 'chk' ? t.checked : k === 'q' ? num(t.value) : t.value.trim()); return true; }
  if (d.pv) { const v = t.value.trim(); if (v && v !== ctx().auto[d.pv]) plan.v[d.pv] = v; else delete plan.v[d.pv]; savePlan(`v.${d.pv}`); } else if (d.pexp) { const [i, k] = d.pexp.split('|'); plan.exp[i][k] = k === 'n' || k === 'u' ? t.value.trim() : num(t.value); savePlan('exp'); } else if (d.pinc) { const [i, k] = d.pinc.split('|'); plan.inc[i][k] = num(t.value); savePlan('inc'); } else if (d.pprize) { const [g, i] = d.pprize.split('|'); plan.prize = cp(plan.prize); plan.prize[g][i] = num(t.value) || 0; savePlan('prize'); } else return false;
  return true;
}
function planClick(d) {
  if ('fw' in d) { flt.w = d.fw; render(); return true; }
  if ('crewadd' in d) { const up = crewSeed(crew()); Object.assign(crewRaw, up); crewSave(up); render(); return true; }
  if (d.crewdel) { const x = crewRaw[d.crewdel]; if (x.n && !confirm(`刪除「${x.r}」？`)) return true; delete crewRaw[d.crewdel]; crewSave({ [d.crewdel]: null }); render(); return true; }
  if (d.dview) { view = d.dview; render(); scrollTo(0, 0); return true; }
  if (d.go) { view = 'fill'; tab = d.go; render(); scrollTo(0, 0); return true; }
  if (d.prt) { doPrint(d.prt).catch(e => toast(`失敗：${e.message}`)); return true; }
  if (d.pneed) {
    const x = missing(ctx()).find(y => y.docs.includes(d.pneed)); view = 'fill'; if (x) tab = x.tab; render();
    const el = document.querySelector('.pform .need') || $('.pform'); el.scrollIntoView({ block: 'center' }); if (el.focus) el.focus({ preventScroll: true }); return true;
  }
  if ('pcarry' in d) { if (prev) useCarry(prev); else pickCarry(); return true; }
  if ('pschools' in d) { prevSchools().catch(e => toast(`失敗：${e.message}`)); return true; }
  if (d.paper) { exportPaper(d.paper); return true; }
  if ('parkopen' in d) parkOpen = !parkOpen; else if (d.ptab) tab = d.ptab;
  else if ('pexpadd' in d) { plan.exp.push({ n: '', u: '', p: '', q: '', d: '' }); savePlan('exp'); } else if (d.pexpdel) { plan.exp.splice(Number(d.pexpdel), 1); savePlan('exp'); } else return false;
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
  const [parking, receipt, staff, org, docs, teamacl, hev, hsched] = await once(() => Promise.all(['parking', 'desk/receipt', 'desk/staff', 'desk/staffOrg', 'desk/docs', 'teamacl', 'desk/events', 'desk/sched'].map(p => (p === 'desk/events' || p === 'desk/sched' ? db.get(db.ref(database, `${ROOT}/${p}`)).then(x => x.val()) : get(p)))));
  // 賽程還沒公開時，籤表與時間表只在管理員區
  if (hev != null || hsched != null) { useHold(hev, hsched); s = getState(); }
  desk = { parking, receipt, teamacl };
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
  const pt = ev.target.closest('[data-fw],[data-crewadd],[data-crewdel],[data-dview],[data-go],[data-prt],[data-parkopen],[data-ptab],[data-pneed],[data-pexpadd],[data-pexpdel],[data-pcarry],[data-pschools],[data-paper]');
  if (pt) { planClick(pt.dataset); return; }
  const t = ev.target.closest('[data-rcload],[data-shadd],[data-shdel],[data-rfparse],[data-rfdel],[data-rcall]'); if (!t) return;
  const s = getState(), d = t.dataset;
  if ('rcload' in d) {
    try { await login(s, false); } catch (err) { toast(/permission/i.test(err.message || '') ? '這個帳號沒有管理員權限' : `帶入失敗：${err.message}`); }
    return;
  }
  if (docsAction(d)) render();
});
// 重畫後游標回到原本的格子（按 Tab 跳下一格時不會跑掉）
const refocus = fn => { setTimeout(() => { const a = document.activeElement, k = a && ['pv', 'pexp', 'pinc', 'pprize', 'pk', 'crew'].find(x => a.dataset && a.dataset[x]), v = k && a.dataset[k]; fn(); if (k) { const el = document.querySelector(`[data-${k}="${CSS.escape(v)}"]`); if (el) { el.focus({ preventScroll: true }); if (el.select) el.select(); } } }); };
const onInput = ev => { if (planInput(ev.target)) { if (ev.type === 'change') refocus(render); return; } const r = docsInput(ev.target); if (r) render(); };
document.addEventListener('change', onInput);
document.addEventListener('input', ev => { if (!Object.keys(ev.target.dataset).some(k => /^(p(v|exp|inc|prize|k)|crew|fby|ftodo)$/.test(k)) && ev.target.matches('input:not([type=checkbox]):not([type=number]), textarea:not([data-rfpaste])')) docsInput(ev.target); });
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
