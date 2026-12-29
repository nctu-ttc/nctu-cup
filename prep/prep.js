// 籌備時程：從決定比賽日期到賽後交接，每件事什麼時候做、誰做、做完沒。只有管理員能用。
// 日期跟著報名設定（比賽日期、報名期程）走；在這裡改比賽日期，確認後會同步到官網、報名、文件和大會台。
import { FIREBASE, ADMINS, CUR_ED, REG_ROOT } from '../live/js/config.js';
import { esc, icon, toast, sysNav, staffHead } from '../live/js/ui.js';
import { defaultSettings, TL_LABEL } from '../reg/js/model.js';
import { askSync, moveTl, metaWith } from '../live/js/sync.js';
import { PHASES, LINKS, todoList, nextUp, when, mdw, day, ymd, shift, diff, today, crewOf, crewForm, crewSeed, crewInit, whoSelect, roleNames } from './tasks.js';

const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/', base = new URL('../', import.meta.url).href;
const N = Number(REG_ROOT.slice(1)), ROOT = `t${N}/desk/todo`, CREW = `handover/e${N}`;
const $ = s => document.querySelector(s);
const st = { ready: false, user: null, admin: false, data: null, view: 'list', who: '', todo: false, open: '', err: '' };
let settings = null, raw = {}, prev = {}, crewRaw = {};

const [{ initializeApp }, db, au] = await Promise.all([import(`${SDK}firebase-app.js`), import(`${SDK}firebase-database.js`), import(`${SDK}firebase-auth.js`)]);
const app = initializeApp(FIREBASE), database = db.getDatabase(app), auth = au.getAuth(app);
db.goOffline(database);
let busy = 0;
const once = async fn => { busy++; db.goOnline(database); try { return await fn(); } finally { if (!--busy) db.goOffline(database); } };
const get = p => db.get(db.ref(database, p)).then(x => x.val());
const parse = v => { try { return typeof v === 'string' ? JSON.parse(v) : v; } catch (e) { return null; } };
const fail = e => toast(/permission/i.test(e.message || '') ? '無法儲存：沒有權限' : `儲存失敗：${e.message}`);

async function load() {
  const [s, a, b, c] = await once(() => Promise.all([get(`reg/${REG_ROOT}/settings`), get(ROOT), get(`t${N - 1}/desk/todo`).catch(() => null), get(CREW)]));
  settings = { ...defaultSettings(), ...(parse(s) || {}) }; raw = a || {}; prev = b || {}; crewRaw = crewInit(c || {}, up => once(() => db.update(db.ref(database, CREW), up)).catch(() => {})); st.data = true; st.err = '';
}
au.onAuthStateChanged(auth, async u => {
  st.ready = true; st.user = u ? u.email : null; st.admin = !!u && ADMINS.includes(u.email);
  if (u && !st.admin) { try { const v = await once(() => get(`admins/${u.email.toLowerCase().replace(/\./g, ',')}`)); st.admin = !!v && v.until > Date.now(); } catch (e) { /* 沒有權限 */ } }
  if (st.admin) { try { await load(); } catch (e) { st.err = '讀不到資料，請重新整理'; } }
  render();
  const h = decodeURIComponent(location.hash.slice(1)); if (h && st.data) jump(h);
});
// 回到這個分頁時讀最新的，別人打的勾才看得到
document.addEventListener('visibilitychange', () => { const a = document.activeElement; if (!document.hidden && st.admin && st.data && !(a && /INPUT|TEXTAREA/.test(a.tagName))) load().then(render, () => {}); });

const crew = () => crewOf(crewRaw);
const mine = t => { if (!st.who) return true; const c = crew().filter(x => x.r === st.who || x.n.split(/[、,，\s]+/).includes(st.who)), eff = t.by || t.role, set = new Set([st.who, ...c.map(x => x.r)]); return [eff, t.chk].some(v => v && (set.has(v) || crew().some(x => x.r === v && x.n.split(/[、,，\s]+/).includes(st.who)))) || eff === '全員'; };

function render() {
  $('#top').innerHTML = `${staffHead('籌備時程', '', base)}<span class="spacer"></span><div class="top-actions">${st.admin ? sysNav('prep', base) : ''}${st.user ? `<div class="top-group"><a href="#" data-signout title="${esc(st.user)}">登出</a></div>` : ''}</div>`;
  if (!st.ready) return;
  if (!st.admin) { $('#main').innerHTML = `<div class="login"><img src="${base}live/img/logo.png?v=2" alt=""><h2>籌備時程</h2>${st.user ? `<p style="color:var(--red)">${esc(st.user)} 沒有管理員權限。</p><button class="btn ghost" data-signout>改用其他帳號</button>` : '<p>僅限管理員登入</p><button class="btn" data-signin>以 Google 帳號登入</button>'}</div>`; return; }
  if (!st.data) { $('#main').innerHTML = `<div class="panel"><p class="muted">${st.err || '讀取中。'}</p></div>`; return; }
  const y = scrollY, all = todoList(settings, raw, prev), list = all.filter(t => mine(t) && !(st.todo && t.ok)), c = crew();
  const names = [...new Set(c.flatMap(x => x.n.split(/[、,，\s]+/)).filter(Boolean))], d = settings.dates || [];
  const views = [['list', '清單'], ['cal', '月曆'], ['crew', '幹部']];
  $('#main').innerHTML = `<div class="phd"><span class="edtag">${esc(settings.edition)}</span><div class="pd"><b>${mdw(d[0])}${d[1] ? `、${mdw(d[1])}` : ''}</b><span class="muted">${(n => (n > 0 ? `還有 ${n} 天` : n >= -1 ? '比賽中' : '已結束'))(diff(d[0], today()))}</span></div><button class="btn ghost sm" data-setday>${icon('edit')}比賽日期</button></div>
    <div class="pnext"><h2>接下來</h2><div>${nextUp(all.filter(mine)).map(t => { const w = when(t.date); return `<button data-jump="${t.id}" class="${w.late ? 'over' : ''}"><span class="${w.late ? 'late' : w.soon ? 'soon' : ''}">${mdw(t.date)}　${w.t}</span><b>${esc(t.name)}</b><i>${esc(t.by || roleNames(c, t.role))}</i></button>`; }).join('') || '<p class="muted">都完成了。</p>'}</div></div>
    <div class="pbar"><div class="pills">${views.map(([k, l]) => `<button class="${st.view === k ? 'on' : ''}" data-view="${k}">${l}</button>`).join('')}</div><span class="spacer"></span>
      ${st.view === 'crew' ? '' : `<select data-who aria-label="負責人"><option value="">全部負責人</option>${[...c.map(x => x.r), ...names].map(n => `<option ${n === st.who ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select><label class="ptg"><input type="checkbox" data-todo ${st.todo ? 'checked' : ''}>未完成</label><button class="btn ghost sm" data-add>${icon('plus')}事項</button>`}</div>
    ${st.view === 'crew' ? `<p class="muted small">和「交接」是同一份名單。</p>${crewForm(c, esc, icon)}` : st.view === 'cal' ? calView(list) : listView(all, list, c)}`;
  scrollTo(0, y);
}
function listView(all, list, c) {
  const done = k => all.filter(t => t.ph === k && t.ok).length, tot = k => all.filter(t => t.ph === k).length;
  const cur = (PHASES.find(([k]) => done(k) < tot(k)) || [])[0];
  return `<div class="tline ptl">${PHASES.map(([k, l], i) => {
    const rows = list.filter(t => t.ph === k); if (!rows.length) return '';
    const n = done(k), m = tot(k), full = n === m;
    return `<section class="tst ${full ? 'done' : k === cur ? 'now' : ''}"><span class="dot">${full ? icon('check') : i + 1}</span><header><h2>${l}</h2><span class="spacer"></span><span class="cnt">${n} / ${m}</span></header>${rows.map(t => row(t, c)).join('')}</section>`;
  }).join('') || '<p class="muted">沒有符合的事項。</p>'}</div>`;
}
function row(t, c) {
  const w = t.date ? when(t.date) : {}, op = st.open === t.id, k = f => `data-td="${esc(t.id)}|${f}"`, L = LINKS[t.link];
  return `<div class="ptr ${t.ok ? 'ok' : w.late ? 'over' : ''}" id="t-${esc(t.id)}"><input type="checkbox" class="tk" ${k('ok')} ${t.ok ? 'checked' : ''} aria-label="完成">
    <span class="pdt ${t.ok ? '' : w.late ? 'late' : w.soon ? 'soon' : ''}">${mdw(t.date)}${t.time ? `<i>${t.time}</i>` : ''}</span>
    <button class="pnm" data-open="${esc(t.id)}" aria-expanded="${op}"><b>${esc(t.name)}</b>${!t.ok && w.late ? '<em>已超過預定時程</em>' : ''}${icon(op ? 'chevup' : 'chevdown')}</button>
    ${whoSelect(c, t.by, `${k('by')} aria-label="負責人"`, t.role, esc)}
    <span class="plk">${L ? `<a href="${base}${L[1]}" target="_blank" rel="noopener">${L[0]}</a>` : ''}</span></div>
    ${op ? `<div class="pmore">${t.linked ? `<p>日期取自報名設定的「${TL_LABEL[t.tl]}」 <button class="btn ghost sm" data-settl="${t.tl}">${icon('edit')}修改</button></p>` : `<label>日期<input type="date" ${k('off')} value="${t.date}"></label>`}
      <label>檢查人${whoSelect(c, t.chk, k('chk'), '', esc)}</label><label class="w">事項<input ${k('name')} value="${esc(t.name)}" maxlength="80"></label><label class="w">說明<textarea ${k('note')} rows="${Math.min(8, Math.max(2, t.note.split('\n').length + 1))}">${esc(t.note)}</textarea></label>
      <div class="w"><button class="btn ghost sm" data-del="${esc(t.id)}">${icon('close')}刪除</button></div></div>` : t.note && !t.ok ? `<p class="pnote ${w.late ? 'over' : ''}">${esc(t.note).replace(/\n/g, '<br>')}</p>` : ''}`;
}
/** 月曆：從第一件事的月份排到比賽後一個月，賽後很久的（封存）不放 */
function calView(list) {
  const L = list.filter(t => t.date && diff(t.date, settings.dates[0]) <= 40); if (!L.length) return '<p class="muted">沒有符合的事項。</p>';
  const by = {}; L.forEach(t => (by[t.date] = by[t.date] || []).push(t));
  const a = day(L[0].date), z = day(L[L.length - 1].date), out = [], now = today();
  for (let m = new Date(a.getFullYear(), a.getMonth(), 1, 12); m <= z; m = new Date(m.getFullYear(), m.getMonth() + 1, 1, 12)) {
    const lead = (m.getDay() + 6) % 7, n = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate(), cells = Array(lead).fill('<div class="x"></div>');
    for (let i = 1; i <= n; i++) { const k = ymd(new Date(m.getFullYear(), m.getMonth(), i, 12)), ts = by[k] || []; cells.push(`<div class="${ts.length ? 'has' : ''} ${k === now ? 'today' : ''} ${settings.dates.includes(k) ? 'game' : ''}"><i>${i}</i>${ts.map(t => `<button data-jump="${esc(t.id)}" class="${t.ok ? 'ok' : k < now ? 'late' : ''}">${esc(t.name)}</button>`).join('')}</div>`); }
    while (cells.length % 7) cells.push('<div class="x"></div>');
    out.push(`<section class="pcal"><h2>${m.getFullYear()} 年 ${m.getMonth() + 1} 月</h2><div class="cg">${['一', '二', '三', '四', '五', '六', '日'].map(x => `<b>${x}</b>`).join('')}${cells.join('')}</div></section>`);
  }
  return out.join('');
}

// ---------------- 儲存 ----------------
/** 一次只寫一件事的一個欄位，幾個人同時改也不會互相蓋掉 */
function save(id, k, v) {
  const old = raw[id]; raw[id] = { ...(old || {}), [k]: v };
  return once(() => db.set(db.ref(database, `${ROOT}/${id}/${k}`), v)).catch(e => { if (old) raw[id] = old; else delete raw[id]; render(); fail(e); });
}
/** 改報名設定：先讀最新的再換掉這幾欄，連同大會台的日期一起寫 */
async function saveSettings(patch) {
  try {
    await once(async () => {
      const cur = { ...defaultSettings(), ...(parse(await get(`reg/${REG_ROOT}/settings`)) || {}) }, next = { ...cur, ...patch(cur) }, { admins, finance, ...pub } = next;
      const ms = v => Date.parse(v) || 0, t = next.timeline || {}, up = { [`reg/${REG_ROOT}/settings`]: JSON.stringify(pub), [`reg/${REG_ROOT}/tl`]: { open: ms(t.open), close: ms(t.close), edit: ms(t.editClose || t.close) } };
      if (CUR_ED === N) { const m = metaWith(await get(`t${N}/pub/meta`), next); if (m) up[`t${N}/pub/meta`] = m; }
      await db.update(db.ref(database), up); settings = next;
    });
    render(); toast('已同步更新');
  } catch (e) { fail(e); }
}
/** 選日期的小視窗；回傳填好的值或 null */
const pick = (title, fields) => new Promise(res => {
  const h = document.createElement('div');
  h.innerHTML = `<div class="modal-bg"><div class="modal" style="width:min(400px,100%)"><h2>${title}</h2>${fields.map(([k, l, v, ty]) => `<label class="pf">${l}<input type="${ty}" data-f="${k}" value="${esc(v || '')}"></label>`).join('')}<div class="row" style="justify-content:flex-end;gap:8px;margin-top:16px"><button class="btn ghost" data-no>取消</button><button class="btn" data-ok>下一步</button></div></div></div>`;
  document.body.append(h);
  h.addEventListener('click', ev => { ev.stopPropagation(); const ok = ev.target.closest('[data-ok]'); if (!ok && !ev.target.closest('[data-no]') && !ev.target.classList.contains('modal-bg')) return; const v = Object.fromEntries([...h.querySelectorAll('[data-f]')].map(i => [i.dataset.f, i.value])); h.remove(); res(ok ? v : null); });
});
async function setDay() {
  const d = settings.dates || [], v = await pick('比賽日期', [['a', '第一天', d[0], 'date'], ['b', '第二天', d[1], 'date']]); if (!v) return;
  if (!/^20\d\d-/.test(v.a)) { toast('日期沒填完整'); return; }
  const n = diff(v.a, d[0]); if (n && v.b === d[1]) v.b = d[1] ? shift(d[1], n) : '';
  if (v.b && v.b <= v.a) { toast('第二天要在第一天之後'); return; }
  if (v.a === d[0] && v.b === (d[1] || '')) return;
  const f = (x, y) => [mdw(x), y ? mdw(y) : ''].filter(Boolean).join('、');
  const r = await askSync('day', [['比賽日期', f(d[0], d[1]), f(v.a, v.b)]], n); if (!r) return;
  saveSettings(cur => ({ dates: [v.a, v.b], ...(r.move ? { timeline: moveTl(cur.timeline, n) } : {}) }));
}
async function setTl(k) {
  const old = (settings.timeline || {})[k] || '', v = await pick(TL_LABEL[k], [['v', '日期', old, /T/.test(old || 'T') && !['publish', 'waitMailStart', 'waitMailEnd'].includes(k) ? 'datetime-local' : 'date']]); if (!v || v.v === old) return;
  if (!/^20\d\d-/.test(v.v)) { toast('日期沒填完整'); return; }
  const f = x => `${mdw(x)}${/T/.test(x) ? x.slice(11, 16) : ''}`;
  if (await askSync('tl', [[TL_LABEL[k], f(old), f(v.v)]])) saveSettings(cur => ({ timeline: { ...cur.timeline, [k]: v.v } }));
}
const jump = id => { st.view = 'list'; st.open = id; if (!todoList(settings, raw, prev).filter(mine).some(t => t.id === id)) st.who = ''; render(); const el = document.getElementById(`t-${id}`); if (el) el.scrollIntoView({ block: 'center' }); };

document.addEventListener('click', async ev => {
  const b = ev.target.closest('button, [data-signout]'); if (!b) return; const d = b.dataset;
  if ('signin' in d) au.signInWithPopup(auth, new au.GoogleAuthProvider()).catch(e => toast(`登入失敗：${e.message}`));
  else if ('signout' in d) { ev.preventDefault(); au.signOut(auth); }
  else if (d.view) { st.view = d.view; render(); } else if (d.open) { st.open = st.open === d.open ? '' : d.open; render(); } else if (d.jump) jump(d.jump);
  else if ('setday' in d) setDay(); else if (d.settl) setTl(d.settl);
  else if ('add' in d) {
    const id = `x${Date.now().toString(36)}`, off = diff(today(), settings.dates[0]) > 0 ? 7 : Math.max(diff(today(), settings.dates[0]), -96);
    raw[id] = { name: '新事項', off }; st.who = ''; jump(id); const i = document.querySelector(`[data-td="${id}|name"]`); if (i) i.select();
    once(() => db.set(db.ref(database, `${ROOT}/${id}`), raw[id])).catch(e => { delete raw[id]; render(); fail(e); });
  } else if (d.del) {
    const id = d.del, t = todoList(settings, raw, prev).find(x => x.id === id); if (!confirm(`刪除「${t.name}」？下一屆也不會出現。`)) return;
    st.open = ''; save(id, 'del', true); render();
  } else if ('crewadd' in d) { const up = crewSeed(crew()); Object.assign(crewRaw, up); render(); once(() => db.update(db.ref(database, CREW), up)).catch(fail); }
  else if (d.crewdel) { const x = crewRaw[d.crewdel]; if (x.n && !confirm(`刪除「${x.r}」？`)) return; delete crewRaw[d.crewdel]; render(); once(() => db.set(db.ref(database, `${CREW}/${d.crewdel}`), null)).catch(fail); }
});
document.addEventListener('change', ev => {
  const t = ev.target, d = t.dataset;
  if ('who' in d) { st.who = t.value; render(); } else if ('todo' in d) { st.todo = t.checked; render(); }
  else if (d.crew) { const [id, k] = d.crew.split('|'), v = t.value.trim(); if (k === 'r' && !v) { render(); return; } crewRaw[id] = { ...crewRaw[id], [k]: v }; once(() => db.set(db.ref(database, `${CREW}/${id}/${k}`), v || null)).catch(fail); }
  else if (d.td) {
    const [id, k] = d.td.split('|'), v = t.value.trim();
    if (k === 'off') { if (!/^20\d\d-/.test(v)) return; save(id, 'off', diff(v, settings.dates[0])); } else if (k === 'name') { if (!v) { render(); return; } save(id, k, v); } else save(id, k, k === 'ok' ? t.checked : v);
    // 等焦點移到下一格再重畫，免得點到的東西消失
    if (k === 'note' || k === 'name') return; setTimeout(render);
  }
});
