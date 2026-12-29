// 報名管理：報名回覆、名額、候補遞補、繳費對帳、修改紀錄、設定（含常見問題）
import { GROUPS, EVENTS, KIND, UNIT_WORD, STATUS_TEXT, PAY_TEXT, TL_LABEL, phase, quotaOf, waitRank, stOf, isCapped, timelineFrom, feeOf, payState, paidSum, leadOf, batchRegs, entryName, fmtMoney, fmtTime, fmtDT, fmtRange, noticeParts } from './model.js';
import { sysNav } from '../../live/js/sysnav.js';
import { getState, update, subscribe, resetDemo, DEMO, getUser, onUser, signIn, signOut, wipeRegs, syncLive } from './store.js';
import { askSync, moveTl } from '../../live/js/sync.js';
import '../../live/js/ui.js'; // 手機版的選單鈕
import { esc, $, $$, icon, toast, header, demoBar } from './ui.js';

const ROLE_KEY = 'jdb-reg-role';
let role = (() => { try { return localStorage.getItem(ROLE_KEY) || 'finance'; } catch (e) { return 'finance'; } })(); // admin | finance（總召、總務）
let tab = 'sheet';
const sheet = { q: '', ev: '', st: '', sort: null, dir: 1 };
let detail = null; // 打開明細的報名 id
// 連資料庫時：管理員都看得到繳費與對帳，不另外分總務身分
const fin = () => (DEMO ? role === 'finance' : true); // 連資料庫時：管理員都看得到繳費與對帳
const BY = () => (DEMO ? (fin() ? 'finance@example.com' : 'admin@example.com') : getUser().email);

const TABS = [['sheet', '報名回覆'], ['quota', '名額'], ['wait', '候補遞補'], ['pay', '繳費對帳'], ['req', '修改紀錄', 1], ['set', '設定', 1]];

function render() {
  const st = getState(), u = getUser();
  if (!DEMO && (!u.ready || !u.email || !u.admin || !st.loaded)) {
    $('#top').innerHTML = header(st.settings, '報名管理', u.email ? `<div class="top-group"><span class="who">${icon('user')}<span>${esc(u.email)}</span></span><button class="btn ghost sm" data-gout>登出</button></div>` : '', '../admin/');
    $('#tabs').innerHTML = '';
    $('#main').innerHTML = `<div class="panel narrow center">${!u.ready || (u.admin && !st.loaded) ? '<p class="muted">讀取中。</p>' : !u.email ? '<h2>報名管理</h2><p class="small">僅限管理員</p><button class="btn" data-glogin>以 Google 帳號登入</button>' : `<p>${esc(u.email)} 沒有管理員權限，請先在首頁加入管理員。</p><button class="btn ghost" data-gout>改用其他帳號</button>`}</div>`;
    return;
  }
  $('#top').innerHTML = header(st.settings, '報名管理', sysNav('regadmin', '../') + (DEMO ? `<label class="rolesel">示範身分<select data-role><option value="finance" ${fin() ? 'selected' : ''}>總召、總務</option><option value="admin" ${fin() ? '' : 'selected'}>管理員</option></select></label>` : `<div class="top-group"><span class="who">${icon('user')}<span>${esc(u.email)}</span></span><button class="btn ghost sm" data-gout>登出</button></div>`), '../admin/');
  const unpaid = Object.values(st.regs).filter(r => leadOf(st, r) === r && payState(st, r) === 'reported').length;
  const badge = k => (k === 'pay' && unpaid && fin() ? `<span class="badge">${unpaid}</span>` : '');
  $('#tabs').innerHTML = TABS.filter(([k]) => k !== 'pay' || fin()).map(([k, t, sub]) => `${k === 'req' ? '<span class="tsp"></span>' : ''}<button class="${tab === k ? 'on' : ''}${sub ? ' tsub' : ''}" data-tab="${k}">${t}${badge(k)}</button>`).join('');
  if (tab === 'pay' && !fin()) tab = 'sheet';
  $('#main').dataset.pane = tab;
  $('#main').innerHTML = (DEMO ? demoBar('<button class="btn ghost sm" data-reset>重設示範資料</button>') : '') + ({ sheet: viewSheet, quota: viewQuota, wait: viewWait, pay: viewPay, req: viewReq, set: viewSet }[tab])(st);
  drawDetail();
}

// ---------------- 報名回覆（像試算表） ----------------
const evSum = r => EVENTS.map(ev => { const n = r.entries.filter(e => e.ev === ev && e.status !== 'out').length; return n ? `${ev}${n}` : ''; }).filter(Boolean).join(' ');
const stText = (st, e) => { const k = stOf(st, e); return k === 'wait' ? `${isCapped(st, e) ? '備取' : '候補'} ${waitRank(st, e)}` : STATUS_TEXT[k]; };
function sheetDef(st, name) {
  const base = r => [['contact', '聯絡人', r.contact.name], ['email', 'email', r.contact.email], ['phone', '手機', r.contact.phone || ''], ['pay', '繳費狀態', PAY_TEXT[payState(st, r)]]];
  if (name === 'team') {
    return Object.values(st.regs).flatMap(r => r.entries.filter(e => KIND[e.ev] === 'team').map(e => ({ r, e, cells: [['ts', '時間戳記', fmtTime(e.ts), e.ts], ['ev', '項目', e.ev], ['unit', '單位', r.unit], ['name', '隊名', e.name], ['coach', '教練', e.coach], ['leader', '領隊', e.leader], ['captain', '隊長', e.captain],
      ['members', '隊員', (e.members || []).join('、')], ['n', '人數', (e.members || []).length, (e.members || []).length], ['st', '狀態', stText(st, e)], ...base(r)] })));
  }
  if (name === 'ind') {
    return Object.values(st.regs).flatMap(r => r.entries.filter(e => KIND[e.ev] !== 'team').map(e => ({ r, e, cells: [['ts', '時間戳記', fmtTime(e.ts), e.ts], ['ev', '項目', e.ev], ['unit', '單位', r.unit], ['name', '選手', entryName(e)], ['st', '狀態', stText(st, e)], ...base(r)] })));
  }
  return Object.values(st.regs).map(r => { const f = feeOf(st, r); return { r, e: null, cells: [['ts', '時間戳記', fmtTime(r.createdAt), r.createdAt], ['grp', '組別', GROUPS[r.group].name], ['unit', '單位', r.unit], ['contact', '聯絡人', r.contact.name], ['email', 'email', r.contact.email], ['phone', '手機', r.contact.phone || ''],
    ['eds', '共同管理', (r.editors || []).join('、')], ['sum', '報名項目', evSum(r)], ['park', '停車證', r.parking || 0, r.parking || 0], ...(fin() ? (leadOf(st, r) === r ? [['fee', '應繳', f.total, f.total], ['paid', '已回報', paidSum(st, r), paidSum(st, r)]] : [['fee', '應繳', '併上筆'], ['paid', '已回報', '']]) : []), ['pay', '繳費狀態', PAY_TEXT[payState(st, r)]], ['note', '備註', r.note || ''], ['upd', '最後修改', fmtTime(r.updatedAt), r.updatedAt]] }; });
}
/** 表格預設只顯示五欄，其餘點一列展開 */
const SHORT = { entry: ['ts', 'name', 'ev', 'st', 'contact', 'pay'], unit: ['ts', 'unit', 'grp', 'sum', 'contact', 'pay'] };
const shortCols = x => SHORT[x.e ? 'entry' : 'unit'].map(k => { const c = x.cells.find(y => y[0] === k); return k === 'name' && c ? [k, '隊名／選手', c[2], c[3]] : c; });
const isUnit = () => sheet.ev === 'unit';
function sheetRows(st, name) {
  const names = name ? [name] : isUnit() ? ['unit'] : sheet.ev ? [KIND[sheet.ev] === 'team' ? 'team' : 'ind'] : ['team', 'ind'];
  // 報名者刪掉的隊伍、選手不列（單位明細與修改紀錄看得到）
  let rows = names.flatMap(n => sheetDef(st, n)).filter(x => !x.e || x.e.status !== 'out');
  if (sheet.ev && !isUnit()) rows = rows.filter(x => x.e.ev === sheet.ev);
  if (sheet.st && !isUnit()) rows = rows.filter(x => stOf(st, x.e) === sheet.st);
  const ts = sheet.q.split(/\s+/).filter(Boolean);
  if (ts.length) rows = rows.filter(x => { const t = x.cells.map(c => c[2]).join(' '); return ts.every(k => t.includes(k)); });
  const k = sheet.sort, cell = (x, key) => x.cells.find(c => c[0] === key);
  rows = rows.slice().sort((a, b) => {
    if (!k) return (a.cells[0][3] || 0) - (b.cells[0][3] || 0);
    const ca = cell(a, k), cb = cell(b, k);
    const va = ca ? (ca[3] ?? ca[2]) : '', vb = cb ? (cb[3] ?? cb[2]) : '';
    return (typeof va === 'number' && typeof vb === 'number' ? va - vb : String(va).localeCompare(String(vb), 'zh-Hant')) * sheet.dir;
  });
  return rows;
}
const rowKey = x => `${x.r.id}|${x.e ? x.e.id : ''}`;
let openRow = '';
function viewSheet(st) {
  const rows = sheetRows(st);
  const head = rows[0] ? shortCols(rows[0]) : SHORT[isUnit() ? 'unit' : 'entry'].map(k => [k, { ts: '時間戳記', name: '隊名／選手', ev: '項目', st: '狀態', contact: '聯絡人', pay: '繳費狀態', unit: '單位', grp: '組別', sum: '報名項目' }[k]]);
  const opt = (v, t, cur) => `<option value="${v}" ${cur === v ? 'selected' : ''}>${t}</option>`;
  const cls = x => (x.e && stOf(st, x.e) === 'out' ? 'dim' : x.e && stOf(st, x.e) === 'wait' ? 'waitrow' : x.e && stOf(st, x.e) === 'unpaid' ? 'unpaidrow' : '');
  const more = x => { const shown = SHORT[x.e ? 'entry' : 'unit']; return `<tr class="xrow"><td colspan="${head.length + 1}"><div class="xgrid">${x.cells.filter(c => !shown.includes(c[0]) && c[2] !== '' && c[2] != null).map(c => `<div><span>${esc(c[1])}</span>${esc(c[2])}</div>`).join('')}</div><button class="btn ghost sm" data-unit="${x.r.id}">單位明細</button></td></tr>`; };
  return `<div class="panel"><div class="row frow">
      <select data-fev aria-label="項目">${opt('', '全部項目', sheet.ev)}${EVENTS.map(e => opt(e, e, sheet.ev)).join('')}${opt('unit', '報名單位', sheet.ev)}</select>
      ${isUnit() ? '' : `<select data-fst aria-label="狀態">${opt('', '全部狀態', sheet.st)}${opt('ok', '正取', sheet.st)}${opt('unpaid', '待匯款', sheet.st)}${opt('wait', '候補', sheet.st)}</select>`}
      <label class="sbox">${icon('search')}<input id="sq" type="search" placeholder="搜尋" value="${esc(sheet.q)}"></label><span class="spacer"></span>
      <span class="small muted">${rows.length} 筆</span><button class="btn ghost sm" data-xlsx aria-label="匯出 Excel" title="匯出 Excel">${icon('download')}Excel</button></div>
    <div class="gsheet short"><table><thead><tr><th class="rn"></th>${head.map(c => `<th data-sort="${c[0]}" class="${sheet.sort === c[0] ? 'on' : ''}">${esc(c[1])}${sheet.sort === c[0] ? (sheet.dir > 0 ? ' ▲' : ' ▼') : ''}</th>`).join('')}</tr></thead>
      <tbody>${rows.map((x, i) => { const k = rowKey(x), o = openRow === k; return `<tr data-row="${esc(k)}" class="${cls(x)}${o ? ' open' : ''}"><td class="rn">${i + 1}</td>${shortCols(x).map(c => `<td class="c-${c[0]}">${esc(c ? c[2] : '')}</td>`).join('')}</tr>${o ? more(x) : ''}`; }).join('')}</tbody></table></div>
</div>`;
}
async function exportXlsx(st) {
  if (!window.ExcelJS) { toast('Excel 元件載入中，請稍候再按一次'); return; }
  const wb = new window.ExcelJS.Workbook();
  const names = isUnit() ? ['unit'] : sheet.ev ? [KIND[sheet.ev] === 'team' ? 'team' : 'ind'] : ['team', 'ind'];
  const TITLE = { team: '團體賽', ind: '個人賽', unit: '報名單位' };
  names.forEach(n => {
    const rows = sheetRows(st, n), cols = (rows[0] || sheetDef(st, n)[0] || { cells: [] }).cells;
    const ws = wb.addWorksheet(TITLE[n]);
    ws.addRow(cols.map(c => c[1])).font = { bold: true };
    rows.forEach(x => ws.addRow(x.cells.map(c => (c[0] === 'ts' || c[0] === 'upd' ? new Date(c[3]) : c[2]))));
    ws.columns.forEach((c, i) => { c.width = Math.min(40, Math.max(8, ...rows.slice(0, 200).map(x => String(x.cells[i] ? x.cells[i][2] : '').length * 1.8), cols[i] ? cols[i][1].length * 2 : 8)); });
    ws.getColumn(1).numFmt = 'yyyy/m/d hh:mm';
    ws.views = [{ state: 'frozen', ySplit: 1 }];
  });
  const buf = await wb.xlsx.writeBuffer();
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([buf])); a.download = `報名回覆_${sheet.ev && !isUnit() ? sheet.ev : names.map(n => TITLE[n]).join('')}.xlsx`; a.click();
}

// ---------------- 名額 ----------------
const BASIS = { submit: '送出報名', report: '回報匯款', received: '總務確認收到' };
const num = v => (v === Infinity ? '不限' : v);
function viewQuota(st) {
  const s = st.settings;
  return `<div class="panel"><h2>各項目名額</h2><p class="small muted" style="margin:0 0 8px">提交報名表並完成${BASIS[s.basis]}才算完成報名。</p>
    <table class="list qt"><thead><tr><th>項目</th><th class="r">上限</th><th class="r">預留</th><th class="r">正取</th><th class="r">待匯款</th><th class="r">候補</th><th class="r">剩餘</th><th style="width:28%"></th></tr></thead><tbody>
    ${EVENTS.map(ev => { const q = quotaOf(st, ev), pct = q.open === Infinity ? 0 : q.open ? Math.min(100, Math.round(q.ok / q.open * 100)) : 0; return `<tr><td><b>${ev}</b> <span class="small muted">（${UNIT_WORD[KIND[ev]]}）</span></td><td class="r">${q.quota || '不限'}</td><td class="r">${q.reserved || ''}</td><td class="r"><b>${q.ok}</b></td><td class="r">${q.unpaid || ''}</td><td class="r">${q.wait || ''}</td><td class="r">${q.full ? '<span class="st wait">已額滿</span>' : num(q.left)}</td><td>${q.open === Infinity ? '' : `<div class="bar"><span style="width:${pct}%" class="${q.full ? 'full' : ''}"></span></div>`}</td></tr>`; }).join('')}</tbody></table></div>`;
}

// ---------------- 候補遞補 ----------------
function viewWait(st) {
  const s = st.settings, now = Date.now(), t = s.timeline;
  const promoted = Object.values(st.regs).flatMap(r => r.entries.filter(e => e.promotedAt && e.status !== 'out').map(e => ({ r, e }))).sort((a, b) => b.e.promotedAt - a.e.promotedAt);
  const blocks = EVENTS.map(ev => { const q = quotaOf(st, ev), c = s.events[ev]; if (!q.wait) return ''; return `<div class="panel"><div class="row"><h2 style="margin:0">${ev} 候補（${q.wait}）</h2><span class="small muted">${q.left === Infinity || q.left ? `目前尚餘 ${num(q.left)} 名額` : '目前沒有空出的名額'}${c.perUnitOk ? '，順序為每輪每校遞補一位' : ''}</span><span class="spacer"></span><button class="btn ghost sm" data-failall="${ev}">${icon('mail')}擬未遞補通知信</button></div>
      <table class="list"><thead><tr><th>順位</th><th>單位</th><th>隊名／選手</th><th>報名時間</th><th></th></tr></thead><tbody>${q.waitList.map((x, i) => `<tr><td>${i + 1}</td><td>${esc(x.r.unit)}</td><td>${esc(entryName(x.e))}</td><td class="small">${fmtTime(x.e.ts)}</td><td class="r"><button class="btn sm" data-promote="${x.r.id}|${x.e.id}">${icon('check')}遞補</button></td></tr>`).join('')}</tbody></table></div>`; }).join('');
  return `${fold('flow', '遞補流程', `<ol class="small" style="margin:0;padding-left:20px;line-height:1.8"><li>報名與匯款確認截止（${fmtDT(t.close)}）後，有空出的名額時，按候補名單的「遞補」，該筆改為正取並設定繳費期限（${s.payDays} 天，可在設定修改）。</li><li>系統開啟一封寫好的候補成功信（應繳金額、匯款資訊、繳費期限），由總務確認後寄出。候補匯款期間：${fmtRange(t.waitPayStart, t.waitPayEnd)}。</li><li>沒有遞補到的，按「擬未遞補通知信」，用密件副本一次寄給同項目所有未遞補的聯絡人。候補信預計 ${fmtRange(t.waitMailStart, t.waitMailEnd)} 寄出。</li><li>期限內未回報匯款會在下方標示，由大會決定是否繼續往下遞補。</li></ol>`)}
    ${blocks || '<div class="panel"><p class="muted">目前沒有候補。</p></div>'}
    ${promoted.length ? `<div class="panel"><h2>已遞補</h2><table class="list"><thead><tr><th>項目</th><th>單位</th><th>隊名／選手</th><th>遞補時間</th><th>繳費期限</th><th>繳費狀態</th><th></th></tr></thead><tbody>${promoted.map(({ r, e }) => { const ps = payState(st, r), late = Date.parse(e.payDue) < now && (ps === 'none'); return `<tr class="${late ? 'late' : ''}"><td>${e.ev}</td><td>${esc(r.unit)}</td><td>${esc(entryName(e))}</td><td class="small">${fmtTime(e.promotedAt)}</td><td class="small">${esc(fmtDT(e.payDue))}${late ? ' <b style="color:var(--red)">已逾期</b>' : ''}</td><td><span class="pay ${ps}">${PAY_TEXT[ps]}</span></td><td class="r"><button class="btn ghost sm" data-pmail="${esc(r.id)}|${esc(e.id)}">${icon('mail')}再開一次信</button></td></tr>`; }).join('')}</tbody></table></div>` : ''}`;
}
/** 信裡的報名系統連結：所有人同一個網址，登入後只看得到自己的報名紀錄 */
const REG_URL = 'https://nctu-ttc.tw/reg/#rec';
function promoteMail(st, r, e) {
  const s = st.settings, f = feeOf(st, r);
  const to = [r.contact.email, ...(r.editors || [])].join(',');
  const subj = `【${s.title}】${e.ev} ${entryName(e)} 候補成功通知`;
  const body = `${r.contact.name} 您好：\n\n${r.unit} ${e.ev}「${entryName(e)}」已由候補遞補成功。\n\n目前應繳金額：${f.total.toLocaleString('en-US')} 元（已含遞補的項目）\n匯款帳號：${s.bank.name}（${s.bank.code}）${s.bank.account}\n請於 ${fmtDT(e.payDue)} 前完成匯款，並登入報名系統填寫匯款回報，逾期恕不受理。\n報名系統：${REG_URL}\n\n若不參加，也請回覆告知，我們會通知下一位候補。\n\n${s.edition}${s.title}大會 敬上`;
  return gmail({ to, su: subj, body });
}
/** 未遞補通知：同項目所有還在候補的聯絡人，密件副本一封 */
function failMail(st, ev) {
  const s = st.settings, q = quotaOf(st, ev);
  const bcc = [...new Set(q.waitList.flatMap(x => [x.r.contact.email, ...(x.r.editors || [])]))].join(',');
  const subj = `【${s.title}】${ev} 候補結果通知`;
  const body = `各位參賽者您好：\n\n感謝報名${s.edition}${s.title}。${ev} 名額已滿，很抱歉這次未能遞補成功。\n\n期待明年再見！\n\n${s.edition}${s.title}大會 敬上`;
  return gmail({ bcc, su: subj, body });
}
/** 提醒還沒回報匯款的聯絡人（密件副本） */
function remindMail(st) {
  const s = st.settings, regs = Object.values(st.regs).filter(r => leadOf(st, r) === r && payState(st, r) === 'none');
  const bcc = [...new Set(regs.flatMap(r => [r.contact.email, ...(r.editors || [])]))].join(',');
  const body = `各位參賽者您好：\n\n我們還沒有收到您的匯款回報。完成匯款後，請登入報名系統填寫匯款金額、匯款時間與帳號末五碼，提交報名表並完成匯款回報才算報名成功。\n報名系統：${REG_URL}\n\n報名與匯款確認截止：${fmtDT(s.timeline.close)}\n匯款帳號：${s.bank.name}（${s.bank.code}）${s.bank.account}\n\n${s.edition}${s.title}大會 敬上`;
  return gmail({ bcc, su: `【${s.title}】匯款回報提醒`, body });
}
/** 用 Gmail 開啟寫好的信 */
const gmail = p => `https://mail.google.com/mail/?view=cm&fs=1&${Object.entries(p).filter(([, v]) => v).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&')}`;

/** 在新分頁用 Gmail 開啟寫好的信 */
function openMail(url) { window._lastMail = url; window.open(url, '_blank', 'noopener'); }

// ---------------- 繳費對帳（總召、總務） ----------------
let payFilter = 'reported';
const evOf = (st, r) => EVENTS.map(ev => { const n = batchRegs(st, r).reduce((a, x) => a + x.entries.filter(e => e.ev === ev && e.status !== 'out').length, 0); return n ? `${ev} ${n}` : ''; }).filter(Boolean).join('、');
const unitsOf = (st, r) => [...new Set(batchRegs(st, r).map(x => x.unit))].map(esc).join('、');
function viewPay(st) {
  const regs = Object.values(st.regs).filter(r => leadOf(st, r) === r).sort((a, b) => a.createdAt - b.createdAt);
  const cnt = k => regs.filter(r => payState(st, r) === k).length;
  const list = regs.filter(r => !payFilter || payState(st, r) === payFilter);
  const act = ['reported', 'mismatch', ''].includes(payFilter), done = ['received', ''].includes(payFilter);
  const notes = st.settings.payNotices || [];
  const rows = list.map(r => {
    const f = feeOf(st, r), ps = payState(st, r), paid = paidSum(st, r), diff = paid - f.total, can = ps === 'reported' || ps === 'mismatch';
    return `<tr><td><b>${unitsOf(st, r)}</b><div class="small muted">${evOf(st, r)}</div></td><td class="r nowrap">${f.total.toLocaleString('en-US')}</td>
      <td>${(r.pays || []).map(p => `<div class="prep"><b>${Number(p.amount).toLocaleString('en-US')}</b><span class="l5">末五碼 ${esc(p.last5)}</span><span class="small muted">${esc(fmtDT(p.time))}</span></div>`).join('') || '<span class="muted small">尚未回報</span>'}${(r.pays || []).length && diff ? `<div class="small" style="color:var(--red)">${diff > 0 ? '多' : '少'} ${Math.abs(diff).toLocaleString('en-US')}</div>` : ''}</td>
      <td><span class="pay ${ps}">${PAY_TEXT[ps]}</span>${ps === 'mismatch' && r.fin.note ? `<div class="small">${esc(r.fin.note)}</div>` : ''}</td>
      ${done ? `<td class="small nowrap">${ps === 'received' && r.fin.at ? fmtTime(r.fin.at) : ''}</td>` : ''}
      ${act ? `<td>${can ? `<div class="row" style="gap:6px"><button class="btn sm" data-recv="${esc(r.id)}">${icon('check')}已收到</button><button class="btn ghost sm" data-mis="${esc(r.id)}">金額不符</button><input class="note-in" data-mnote="${esc(r.id)}" placeholder="給參賽者備註"></div>` : ''}</td>` : ''}</tr>`;
  }).join('');
  return `<div class="panel"><div class="row"><h2 style="margin:0">繳費對帳</h2><span class="spacer"></span>${cnt('none') ? `<button class="btn ghost sm" data-remind>${icon('mail')}提醒未回報（${cnt('none')}）</button>` : ''}<button class="btn ghost sm" data-payx>${icon('download')}匯出 Excel</button></div>
    <div class="pills" style="margin:8px 0">${[['reported', '待對帳'], ['mismatch', '金額不符'], ['none', '尚未回報'], ['received', '已收到'], ['', '全部']].map(([k, t]) => `<button class="${payFilter === k ? 'on' : ''}" data-pf="${k}">${t}${k ? `（${cnt(k)}）` : ''}</button>`).join('')}</div>
    <table class="list payt"><thead><tr><th>單位</th><th class="r">應繳</th><th>匯款回報</th><th>狀態</th>${done ? '<th>對帳時間</th>' : ''}${act ? '<th>對帳</th>' : ''}</tr></thead><tbody>
    ${rows || '<tr><td colspan="6" class="muted">沒有資料</td></tr>'}</tbody></table></div>
    <div class="panel"><h2>不明款項公告</h2><p class="small muted" style="margin:0 0 8px">有報名過的帳號都看得到，顯示在報名紀錄。</p>
      ${notes.map(x => { const n = noticeParts(x); return `<div class="nrow">${n.at ? `<b>${esc(n.amt)} 元</b><span>收到款項時間：${esc(n.at)}</span>` : `<span>${esc(x.text)}</span>`}<span class="muted">公告時間：${fmtTime(x.ts)}</span><span class="spacer"></span><button class="btn ghost sm danger" data-ndel="${esc(x.id)}" aria-label="刪除" title="刪除">${icon('trash')}</button></div>`; }).join('')}
      <div class="row" style="margin-top:8px">收到款項時間<input type="datetime-local" data-ntime>金額<input type="number" min="1" data-namt style="width:110px">元<button class="btn ghost sm" data-nadd>${icon('plus')}發布</button></div></div>`;
}
async function exportPay(st) {
  if (!window.ExcelJS) { toast('Excel 元件載入中，請稍候再按一次'); return; }
  const wb = new window.ExcelJS.Workbook(), ws = wb.addWorksheet('繳費對帳');
  ws.addRow(['組別', '單位', '項目', '聯絡人', 'email', '應繳', '回報合計', '匯款紀錄', '狀態', '備註', '對帳時間']).font = { bold: true };
  Object.values(st.regs).filter(r => leadOf(st, r) === r).forEach(r => ws.addRow([batchRegs(st, r).map(x => GROUPS[x.group].name).join('、'), [...new Set(batchRegs(st, r).map(x => x.unit))].join('、'), evOf(st, r), r.contact.name, r.contact.email, feeOf(st, r).total, paidSum(st, r), (r.pays || []).map(p => `${fmtDT(p.time)} ${p.amount} 末五碼${p.last5}`).join('\n'), PAY_TEXT[payState(st, r)], (r.fin && r.fin.note) || '', r.fin && r.fin.at ? new Date(r.fin.at) : '']));
  ws.columns.forEach(c => { c.width = 16; });
  const buf = await wb.xlsx.writeBuffer();
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([buf])); a.download = '繳費對帳.xlsx'; a.click();
}

// ---------------- 修改紀錄 ----------------
let reqQ = '';
const REQ_MAX = 200;
function reqRows(st) {
  const ks = reqQ.split(/\s+/).filter(Boolean);
  const all = Object.values(st.regs).flatMap(r => r.log.map(l => ({ r, l }))).filter(({ r, l }) => { const t = `${r.unit} ${l.text} ${l.by}`; return ks.every(k => t.includes(k)); }).sort((a, b) => b.l.ts - a.l.ts);
  return all.slice(0, REQ_MAX).map(({ r, l }) => `<tr><td class="nowrap">${fmtTime(l.ts)}</td><td class="nowrap">${esc(r.unit)}</td><td>${esc(l.text)}</td><td class="muted">${esc(l.by)}</td></tr>`).join('')
    + (all.length > REQ_MAX ? `<tr><td colspan="4" class="muted">只列出最近 ${REQ_MAX} 筆，共 ${all.length} 筆，其他請用搜尋</td></tr>` : all.length ? '' : '<tr><td colspan="4" class="muted">沒有資料</td></tr>');
}
function viewReq(st) {
  return `<div class="panel"><div class="row frow"><h2 style="margin:0">修改紀錄</h2><span class="spacer"></span><label class="sbox">${icon('search')}<input id="rq" type="search" placeholder="搜尋單位、姓名、帳號" value="${esc(reqQ)}"></label></div>
    <div style="overflow-x:auto"><table class="list small"><thead><tr><th>時間</th><th>單位</th><th>修改內容</th><th>帳號</th></tr></thead><tbody id="rqb">${reqRows(st)}</tbody></table></div></div>`;
}

// ---------------- Q&A ----------------
const MAILS = [['nctuttc@gmail.com', '交大盃信箱'], ['nctugtt@gmail.com', '女桌帳號']];
let qaDraft = null, qaBase = '', qaTyping = false; // 編輯中的 Q&A；qaBase 是草稿依據的資料庫版本
function viewQa(st) {
  const s = st.settings, cur = JSON.stringify(s.qa || []);
  // 資料庫的 Q&A 變了（剛讀到、或別的裝置改過），而這邊沒有正在打的字：用資料庫的版本
  if (!qaDraft || (!qaTyping && cur !== qaBase)) { qaDraft = JSON.parse(cur); qaBase = cur; }
  return `<div id="qawrap"><p class="small muted" style="margin:0 0 10px">顯示在官網常見問題頁</p>
    ${qaDraft.map((x, i) => `<div class="ebox" data-qi="${i}"><div class="row"><b>Q${i + 1}</b><span class="spacer"></span><button class="btn ghost sm" data-qup="${i}" ${i ? '' : 'disabled'} aria-label="上移">${icon('chevup')}</button><button class="btn ghost sm" data-qdown="${i}" ${i < qaDraft.length - 1 ? '' : 'disabled'} aria-label="下移">${icon('chevdown')}</button><button class="btn ghost sm danger" data-qdel="${i}">${icon('trash')}刪除</button></div>
      <label>問題<input data-qf="q" value="${esc(x.q)}"></label><label style="margin-top:6px">回答<textarea data-qf="a" rows="3">${esc(x.a)}</textarea></label></div>`).join('')}
    <button class="btn ghost sm" data-qadd>${icon('plus')}新增問題</button>
    <h3>聯絡方式</h3>
    <div class="grid4"><label>聯絡信箱<select data-qmail>${MAILS.map(([m, t]) => `<option value="${m}" ${s.contactMail === m ? 'selected' : ''}>${t}（${m}）</option>`).join('')}</select></label><label>臉書粉專網址<input data-qfb value="${esc(s.fbUrl)}"></label></div>
    
    <p class="small muted" id="qastat" style="margin:10px 0 0;text-align:right">修改後自動儲存</p></div>`;
}
/** Q&A 自動儲存：打字停 0.6 秒後存；新增、刪除、排序馬上存 */
let qaTimer = 0;
function saveQa(now, noRead) {
  clearTimeout(qaTimer); qaTyping = true;
  const go = () => {
    qaTyping = false;
    if (!qaDraft || !$('[data-qmail]')) return;
    if (!noRead) readQa();
    const list = qaDraft.filter(x => x.q).map(x => ({ ...x })), mail = $('[data-qmail]').value, fb = $('[data-qfb]').value.trim();
    qaBase = JSON.stringify(list);
    update(n => { n.settings.qa = list; n.settings.contactMail = mail; n.settings.fbUrl = fb; });
    const el = $('#qastat'); if (el) { const d = new Date(); el.textContent = `已自動儲存 ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; }
  };
  if (now) go(); else qaTimer = setTimeout(go, 600);
}
function drawQa() { const w = $('#qawrap'); if (w) w.outerHTML = viewQa(getState()); }
function readQa() { if (!qaDraft) return; $$('[data-qi]').forEach(box => { const x = qaDraft[Number(box.dataset.qi)]; x.q = $('[data-qf="q"]', box).value.trim(); x.a = $('[data-qf="a"]', box).value.trim(); }); }

// ---------------- 設定 ----------------
/** 可收合的區塊：點標題列任何地方展開、收起，重畫後保持原樣 */
const folds = new Set(['base']);
const fold = (k, t, body, extra = '') => `<details class="panel afold" data-fold="${k}" ${folds.has(k) ? 'open' : ''}><summary><h2>${t}</h2>${icon('chevdown')}</summary><div class="afb" ${extra}>${body}</div></details>`;
document.addEventListener('toggle', ev => { const k = ev.target.dataset && ev.target.dataset.fold; if (k) ev.target.open ? folds.add(k) : folds.delete(k); }, true);
let showHist = false;
function viewSet(st) {
  const s = st.settings, t = s.timeline || {};
  const f = (k, v, ty = 'text', w = 180) => `<input data-s="${k}" type="${ty}" value="${esc(v)}" style="width:${w}px">`;
  const tl = k => `<label>${TL_LABEL[k]}<input data-tl="${k}" type="${/T/.test(t[k] || 'T') ? 'datetime-local' : 'date'}" value="${esc(t[k] || '')}" style="width:210px"></label>`;
  return `<div class="row setbar"><span class="small muted" id="setstat">修改後自動儲存</span><span class="spacer"></span><button class="btn ghost sm" data-hist>${icon('list')}往年紀錄</button></div>
    ${fold('base', '賽事與期程', `<div class="grid4"><label>名稱${f('title', s.title)}</label><label>屆數${f('edition', s.edition)}</label><label>冠名${f('sponsor', s.sponsor || '')}</label><label>比賽第一天${f('d0', s.dates[0], 'date')}</label><label>比賽第二天${f('d1', s.dates[1], 'date')}</label></div>
    <h3>期程</h3><div class="row small"><button class="btn ghost sm" data-autotl>${icon('swap')}依比賽第一天自動計算</button><span class="muted">照第十三屆的間隔推算，算完可以再個別修改</span></div>
    <div class="grid4">${Object.keys(TL_LABEL).map(tl).join('')}</div>`)}
    ${fold('fee', '繳費', `<div class="grid4"><label>停車證每張（元）${f('parkingPrice', s.parkingPrice, 'number', 100)}</label><label>遞補繳費期限（天）${f('payDays', s.payDays, 'number', 100)}</label>
      <label>匯款銀行${f('bankName', s.bank.name, 'text', 220)}</label><label>銀行代碼${f('bankCode', s.bank.code, 'text', 80)}</label><label>帳號${f('bankAcc', s.bank.account, 'text', 200)}</label>
      <label>完成報名的條件<select data-s="basis">${Object.entries(BASIS).map(([k, x]) => `<option value="${k}" ${s.basis === k ? 'selected' : ''}>提交報名表＋${x}</option>`).join('')}</select></label></div>`)}
    ${fold('evs', '各項目', `<p class="small muted" style="margin:0 0 6px">上限、人數、字數填 0 為不限。</p>
    <table class="list"><thead><tr><th>項目</th><th>上限</th><th>主辦預留</th><th>報名費</th><th>每隊人數</th><th>隊名字數</th><th>每單位上限</th><th>每校正取</th></tr></thead><tbody>
    ${EVENTS.map(ev => { const c = s.events[ev]; const n = (k, v, w = 70) => `<input type="number" min="0" data-ev="${ev}|${k}" value="${v ?? ''}" style="width:${w}px">`; return `<tr><td><b>${ev}</b></td><td>${n('quota', c.quota)}</td><td>${n('reserved', c.reserved)}</td><td>${n('fee', c.fee, 90)}</td><td>${KIND[ev] === 'team' ? `${n('min', c.min, 56)} ～ ${n('max', c.max, 56)} 人` : ''}</td><td>${ev === '社團' ? `${n('nameMax', c.nameMax, 56)} 字` : ''}</td><td>${KIND[ev] !== 'team' ? `${n('perUnit', c.perUnit, 56)} ${UNIT_WORD[KIND[ev]]}` : ''}</td><td>${KIND[ev] !== 'team' ? `${n('perUnitOk', c.perUnitOk, 56)} ${UNIT_WORD[KIND[ev]]}` : ''}</td></tr>`; }).join('')}</tbody></table>
    <div class="grid4"><label>不受每校正取限制的單位${f('hostUnit', s.hostUnit, 'text', 160)}</label></div>`)}
    <div class="panel"><div class="row"><button class="btn ghost" data-archive>${icon('download')}把今年設定存到往年紀錄</button>${DEMO ? '' : '<button class="btn ghost danger" data-wipe>清除全部報名資料</button>'}</div></div>
    ${fold('qa', '常見問題', viewQa(st))}
    ${showHist ? histModal(s) : ''}`;
}
/** 期程時間軸：區間畫成一段，單一時間點畫成一點，比賽日畫成黃色 */
function tlChart(h) {
  const t = h.timeline, D = v => Date.parse(/T/.test(v) ? v : `${v}T00:00`);
  const items = [['open', '開始報名'], ['close', '報名與匯款確認截止'], ['waitMailStart', '寄候補信', 'waitMailEnd'], ['waitPayStart', '候補匯款', 'waitPayEnd'], ['editClose', '名單修改截止'], ['drawAt', '抽籤'], ['publish', '公布籤表']].filter(x => t[x[0]]).map(([a, l, b]) => ({ l, a: D(t[a]), b: b && t[b] ? D(t[b]) : 0, ta: t[a], tb: b ? t[b] : '' }));
  (h.dates || []).filter(Boolean).forEach((d, i) => items.push({ l: `比賽第${i ? '二' : '一'}天`, a: D(d), b: 0, ta: d, game: true }));
  const lo = Math.min(...items.map(x => x.a)), hi = Math.max(...items.map(x => x.b || x.a)), W = v => ((v - lo) / (hi - lo || 1) * 100).toFixed(2);
  const md = v => { const x = fmtDT(v); return x.replace(/^\d{4}\//, ''); };
  return `<div class="tlc"><div class="tlaxis"></div>${items.map((x, i) => `<div class="tlr${x.game ? ' game' : ''}"><span class="tll">${x.l}</span><span class="tlbar">${x.b ? `<i class="seg" style="left:${W(x.a)}%;width:${W(x.b) - W(x.a)}%"></i>` : `<i class="dot" style="left:${W(x.a)}%"></i>`}</span><span class="tld">${x.tb ? fmtRange(x.ta, x.tb) : md(x.ta)}</span></div>`).join('')}</div>`;
}
function histModal(s) {
  const hs = (s.history || []).slice().sort((a, b) => (b.year || 0) - (a.year || 0));
  const q = (c, ev) => (c ? `${c.quota ? `${c.quota} ${UNIT_WORD[KIND[ev]]}` : '不限'}` : '');
  return `<div class="modal-bg"><div class="modal" style="width:min(860px,100%)"><div class="row"><h2 style="margin:0">往年紀錄</h2><span class="spacer"></span><button class="btn ghost sm" data-hist>${icon('close')}</button></div>
    ${hs.map(h => `<div class="ebox"><div class="row"><b>${esc(h.edition)}</b><span class="small muted">${esc((h.dates || []).join('、'))}</span><span class="spacer"></span><button class="btn ghost sm" data-usehist="${esc(h.edition)}">套用到今年</button></div>
      <table class="list small"><thead><tr><th>項目</th><th>名額</th><th>報名費</th><th>其他</th></tr></thead><tbody>${EVENTS.map(ev => { const c = (h.events || {})[ev] || {}; return `<tr><td>${ev}</td><td>${q(c, ev)}</td><td>${c.fee ?? ''}</td><td>${KIND[ev] === 'team' ? `每隊最多 ${c.max || ''} 人${c.nameMax ? `、隊名 ${c.nameMax} 字` : ''}` : c.perUnitOk ? `每校正取 ${c.perUnitOk}` : ''}</td></tr>`; }).join('')}</tbody></table>
      <p class="small">停車證每張 ${h.parkingPrice ?? ''} 元</p>
      ${h.timeline ? tlChart(h) : ''}
      ${(h.notes || []).length ? `<ul class="small" style="margin:6px 0 0;padding-left:20px;line-height:1.7">${h.notes.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}</div>`).join('') || '<p class="muted">還沒有紀錄。</p>'}</div></div>`;
}
/** 設定：改完一欄（離開欄位）就存那一欄。日期沒填完整、名稱清空時不存，避免官網日期或屆數消失 */
let quiet = false; // 自己存的設定不重畫，免得打斷下一個欄位
const D10 = v => { const m = String(v || '').match(/^(\d{4})-(\d\d)-(\d\d)(?:T(.{5}))?/); return m ? `${Number(m[1])}/${Number(m[2])}/${Number(m[3])}${m[4] ? ` ${m[4]}` : ''}` : v; };
/** 這一欄屬於哪一類、改之前是什麼；不影響其他頁的欄位回傳 null */
function syncOf(el, v) {
  const s = getState().settings, d = el.dataset, lab = (el.closest('label') || { firstChild: {} }).firstChild.textContent || '';
  if (d.tl) return ['tl', lab, D10((s.timeline || {})[d.tl]), D10(v)];
  if (d.s === 'd0' || d.s === 'd1') return ['day', lab, D10(s.dates[d.s === 'd0' ? 0 : 1]), D10(v)];
  if (['title', 'edition', 'sponsor'].includes(d.s)) return ['name', lab, s[d.s], v];
  if (/^bank/.test(d.s || '')) return ['bank', lab, s.bank[{ bankName: 'name', bankCode: 'code', bankAcc: 'account' }[d.s]], v];
  if (d.s === 'parkingPrice') return ['fee', lab, s.parkingPrice, v];
  if (d.ev) { const [ev, k] = d.ev.split('|'), l = { quota: '上限', reserved: '主辦預留', fee: '報名費', min: '每隊最少人數', max: '每隊最多人數', nameMax: '隊名字數', perUnit: '每單位上限', perUnitOk: '每校正取' }[k]; return [k === 'fee' ? 'fee' : 'quota', `${ev}${l}`, s.events[ev][k] ?? '', Math.max(0, Number(v) || 0)]; }
  return null;
}
async function saveField(el) {
  const v = el.value.trim(), d = el.dataset, badDate = x => !/^20\d\d-/.test(x);
  if ((d.tl || d.s === 'd0') && badDate(v)) return setStat('日期沒填完整，尚未儲存');
  if (d.s === 'd1' && v && badDate(v)) return;
  if (['title', 'edition', 'parkingPrice', 'payDays'].includes(d.s) && !v) return setStat('不能空白，尚未儲存');
  // 改之前先列出會一起更新的地方；取消就還原
  const y = syncOf(el, v), changed = y && String(y[2] ?? '') !== String(y[3] ?? ''), span = d.s === 'd0' ? Math.round((Date.parse(v) - Date.parse(getState().settings.dates[0])) / 864e5) || 0 : 0;
  if (y && !changed) return;
  const ans = y ? await askSync(y[0], [[y[1], y[2], y[3]]], span) : null;
  if (y && !ans) { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); render(); return; }
  quiet = true;
  const done = update(n => {
    const s = n.settings;
    if (d.tl) s.timeline = { ...s.timeline, [d.tl]: v };
    else if (d.ev) { const [ev, k] = d.ev.split('|'); s.events[ev][k] = Math.max(0, Number(v) || 0); }
    else if (d.s === 'd0' || d.s === 'd1') { s.dates = [...s.dates]; s.dates[d.s === 'd0' ? 0 : 1] = v; if (d.s === 'd0' && span && s.dates[1]) s.dates[1] = moveTl({ x: s.dates[1] }, span).x; if (ans && ans.move) s.timeline = moveTl(s.timeline, span); }
    else if (/^bank/.test(d.s)) s.bank = { ...s.bank, [{ bankName: 'name', bankCode: 'code', bankAcc: 'account' }[d.s]]: v };
    else if (d.s === 'parkingPrice') s.parkingPrice = Number(v) || 0;
    else if (d.s === 'payDays') s.payDays = Number(v) || 3;
    else s[d.s] = v;
  });
  quiet = false;
  if (d.s === 'd0' && span) render();
  if (y && (y[0] === 'day' || y[0] === 'name')) syncLive(getState().settings);
  Promise.resolve(done).then(() => { const t = new Date(); setStat(`已自動儲存 ${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`); }, () => setStat('儲存失敗'));
}
function setStat(t) { const el = $('#setstat'); if (el) el.textContent = t; toast(t); }

// ---------------- 單位明細 ----------------
function drawDetail() {
  const host = $('#modal'), st = getState(), r = detail && st.regs[detail];
  if (!r) { host.hidden = true; host.innerHTML = ''; return; }
  const L = leadOf(st, r), f = feeOf(st, r), ps = payState(st, r), others = batchRegs(st, r).filter(x => x !== r);
  const kv = rows => `<table class="kv"><tbody>${rows.filter(x => x && x[1]).map(([k, v]) => `<tr><th>${k}</th><td>${v}</td></tr>`).join('')}</tbody></table>`;
  const info = kv([
    ['聯絡人', `${esc(r.contact.name)}<br><span class="small">${esc(r.contact.email)}${r.contact.phone ? `　${esc(r.contact.phone)}` : ''}</span>`],
    ['共同管理', (r.editors || []).map(esc).join('<br>')],
    ['備註', esc(r.note || '')],
    ['停車證', `${L.parking || 0} 張`],
    ['繳費狀態', `<span class="pay ${ps}">${PAY_TEXT[ps]}</span>`],
    fin() && ['應繳', `${fmtMoney(f.total)}${others.length ? `<span class="small muted">　與${others.map(x => GROUPS[x.group].name).join('、')}合併繳費</span>` : ''}`],
    fin() && ['已回報', fmtMoney(paidSum(st, r))],
  ]);
  const ent = EVENTS.filter(ev => r.entries.some(e => e.ev === ev)).map(ev => r.entries.filter(e => e.ev === ev).map(e => `<tr class="${e.status === 'out' ? 'dim' : ''}"><td class="nowrap"><b>${e.ev}</b></td><td>${e.members
    ? `<b>${esc(e.name)}</b>${kv([['教練', esc(e.coach || '')], ['領隊', esc(e.leader || '')], ['隊長', esc(e.captain || '')], ['隊員', e.members.map(esc).join('、')]])}`
    : esc(entryName(e))}</td><td class="nowrap r">${stText(st, e)}</td></tr>`).join('')).join('');
  host.hidden = false;
  host.innerHTML = `<div class="modal-bg"><div class="modal" style="width:min(760px,100%)"><div class="row"><span class="gtag">${GROUPS[r.group].name}</span><h2 style="margin:0">${esc(r.unit)}</h2><span class="spacer"></span><button class="btn ghost sm" data-close>${icon('close')}</button></div>
    <h3>基本資料</h3>${info}
    <h3>報名內容</h3><table class="list"><tbody>${ent}</tbody></table>
    <h3>修改紀錄</h3><div class="small log">${r.log.slice().reverse().map(l => `<div>${fmtTime(l.ts)}　${esc(l.by)}　${esc(l.text)}</div>`).join('')}</div></div></div>`;
}

// ---------------- 事件 ----------------
document.addEventListener('click', ev => {
  const row = ev.target.closest('tr[data-row]');
  if (row && !ev.target.closest('button,input')) { openRow = openRow === row.dataset.row ? '' : row.dataset.row; render(); return; }
  if (ev.target.classList.contains('modal-bg')) { if (showHist) { showHist = false; render(); return; } detail = null; drawDetail(); return; }
  const th = ev.target.closest('th[data-sort]');
  if (th) { const k = th.dataset.sort; if (sheet.sort === k) sheet.dir = -sheet.dir; else { sheet.sort = k; sheet.dir = 1; } render(); return; }
  const b = ev.target.closest('button'); if (!b) return;
  const d = b.dataset, st = getState();
  if ('glogin' in d) signIn();
  else if ('gout' in d) signOut();
  else if (d.tab) { tab = d.tab; qaDraft = null; render(); }
  else if ('wipe' in d) { const n = Object.keys(st.regs).length; if (prompt(`清除全部 ${n} 筆報名資料（設定保留），無法復原。確定請輸入「清除」`) !== '清除') return; wipeRegs().then(() => toast('已清除')).catch(err => toast(`清除失敗：${err.message}`)); }
  else if ('reset' in d && DEMO) { if (confirm('重設示範資料？')) { resetDemo(); toast('已重設示範資料'); } }
  else if ('close' in d) { detail = null; drawDetail(); }
  else if (d.unit) { detail = d.unit; drawDetail(); }
  else if ('xlsx' in d) exportXlsx(st);
  else if ('payx' in d) exportPay(st);
  else if (d.pf !== undefined) { payFilter = d.pf; render(); }
  else if (d.recv) { update(n => { const r = n.regs[d.recv]; r.fin = { state: 'received', at: Date.now(), by: BY() }; r.log.push({ ts: Date.now(), by: BY(), text: '總務確認已收到款項' }); }); toast('已標示為已收到款項'); }
  else if ('remind' in d) openMail(remindMail(st));
  else if ('nadd' in d) { const tm = $('[data-ntime]').value, amt = Number($('[data-namt]').value); if (!tm || !amt) { toast('請填寫收到款項時間與金額'); return; } const v = `${fmtDT(tm)} 收到 ${amt.toLocaleString('en-US')} 元，請匯款人回報末五碼與單位`; update(n => { n.settings.payNotices = [...(n.settings.payNotices || []), { id: Math.random().toString(36).slice(2, 8), text: v, at: tm, amt, ts: Date.now() }]; }); toast('已發布'); }
  else if (d.ndel) { update(n => { n.settings.payNotices = (n.settings.payNotices || []).filter(x => x.id !== d.ndel); }); }
  else if (d.mis) { const note = ($(`[data-mnote="${d.mis}"]`).value || '').trim() || '匯款金額與應繳金額不符'; update(n => { const r = n.regs[d.mis]; r.fin = { state: 'mismatch', note, at: Date.now(), by: BY() }; r.log.push({ ts: Date.now(), by: BY(), text: `總務標示金額不符：${note}` }); }); }
  else if (d.promote) {
    const [rid, eid] = d.promote.split('|');
    const q = quotaOf(st, st.regs[rid].entries.find(e => e.id === eid).ev);
    if (q.left !== Infinity && !q.left && !confirm('目前沒有空出的名額，仍要遞補嗎？')) return;
    let url = '';
    update(n => { const r = n.regs[rid], e = r.entries.find(x => x.id === eid); const due = new Date(Date.now() + n.settings.payDays * 864e5 - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 16);
      Object.assign(e, { promotedAt: Date.now(), payDue: due }); const L = leadOf(n, r); if (L.fin && L.fin.state === 'received') L.fin = { ...L.fin, state: 'mismatch', note: '遞補後應繳金額增加，請補匯差額' };
      r.log.push({ ts: Date.now(), by: BY(), text: `${e.ev} ${entryName(e)} 由候補遞補為正取，繳費期限 ${fmtDT(due)}` }); url = promoteMail(n, r, e); });
    openMail(url); toast('已遞補，信件已開啟，確認內容後按寄出');
  }
  else if (d.failall) openMail(failMail(st, d.failall));
  else if (d.pmail) { const [rid, eid] = d.pmail.split('|'); const r = st.regs[rid]; openMail(promoteMail(st, r, r.entries.find(e => e.id === eid))); }
  else if ('hist' in d) { showHist = !showHist; render(); }
  else if ('autotl' in d) { const tl = timelineFrom($('[data-s="d0"]').value); if (!tl) { toast('請先填比賽第一天'); return; } if (!confirm('依比賽第一天重新計算全部期程？目前填的期程會被取代，官網、報名頁、籌備時程、文件也會一起更新。')) return; update(n => { n.settings.timeline = tl; }); render(); toast('已依比賽日期推算並儲存'); }
  else if ('archive' in d) { if (!confirm('把目前的名額、費用、期程存成今年的往年紀錄？')) return; update(n => { const s = n.settings; const rec = { edition: s.edition, year: Number((s.dates[0] || '').slice(0, 4)) || 0, dates: s.dates.slice(), events: JSON.parse(JSON.stringify(s.events)), parkingPrice: s.parkingPrice, timeline: { ...s.timeline }, notes: [] }; s.history = (s.history || []).filter(h => h.edition !== s.edition).concat(rec); }); toast('已存到往年紀錄'); }
  else if (d.usehist) { const h = (st.settings.history || []).find(x => x.edition === d.usehist); if (h && confirm(`套用${h.edition}的名額、費用與各項目限制，期程依今年比賽第一天推算？`)) { update(n => { EVENTS.forEach(ev => { if (h.events[ev]) n.settings.events[ev] = { ...h.events[ev] }; }); if (h.parkingPrice) n.settings.parkingPrice = h.parkingPrice; const tl = timelineFrom(n.settings.dates[0]); if (tl) n.settings.timeline = tl; }); showHist = false; render(); toast('已套用，期程依今年比賽第一天推算'); } }
  else if ('qadd' in d) { readQa(); qaDraft.push({ id: Math.random().toString(36).slice(2, 8), q: '', a: '' }); qaTyping = true; drawQa(); }
  else if (d.qdel) { readQa(); qaDraft.splice(Number(d.qdel), 1); saveQa(true, true); drawQa(); }
  else if (d.qup || d.qdown) { readQa(); const i = Number(d.qup || d.qdown), j = d.qup ? i - 1 : i + 1; [qaDraft[i], qaDraft[j]] = [qaDraft[j], qaDraft[i]]; saveQa(true, true); drawQa(); }
});
document.addEventListener('change', ev => { if (ev.target.matches('[data-fev]')) { const was = isUnit(); sheet.ev = ev.target.value; if (was !== isUnit()) { sheet.sort = null; sheet.st = ''; } openRow = ''; render(); return; } if (ev.target.matches('[data-fst]')) { sheet.st = ev.target.value; openRow = ''; render(); return; } if (ev.target.matches('[data-role]')) { role = ev.target.value; try { localStorage.setItem(ROLE_KEY, role); } catch (e) { /* 無痕 */ } render(); } });
let composing = false;
document.addEventListener('compositionstart', () => { composing = true; });
document.addEventListener('compositionend', ev => { composing = false; if (ev.target.id === 'sq') search(ev.target); });
document.addEventListener('input', ev => { if (ev.target.id === 'sq' && !composing) search(ev.target); });
function search(el) { sheet.q = el.value; const pos = el.selectionStart; render(); const n = $('#sq'); n.focus(); n.setSelectionRange(pos, pos); }
document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && detail) { detail = null; drawDetail(); } });
// 有人在打字（設定、備註）時，其他分頁的更新先不重畫
document.addEventListener('input', ev => { if (tab === 'set' && ev.target.closest('[data-qi], [data-qfb]')) saveQa(); });
document.addEventListener('change', ev => { if (tab === 'set' && ev.target.matches('[data-qmail]')) saveQa(true); });
document.addEventListener('input', ev => { if (ev.target.id === 'rq') { reqQ = ev.target.value; $('#rqb').innerHTML = reqRows(getState()); } });
onUser(() => render());
document.addEventListener('change', ev => { if (tab === 'set' && ev.target.matches('[data-s], [data-tl], [data-ev]')) saveField(ev.target); });
subscribe(() => { if (quiet) return; const a = document.activeElement; if (a && /INPUT|TEXTAREA|SELECT/.test(a.tagName) && a.id !== 'sq') return; render(); });
render();
