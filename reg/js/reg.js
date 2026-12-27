// 報名頁：分頁【我要報名】【報名紀錄】【賽務資訊】（網址 #reg、#rec、#info，官網頁首「報名」選單直接連到各分頁）。
// 頁首用官網共用的選單（chrome.js），登入狀態和頁首的頭像共用。常見問題在官網「其他 > 常見問題」。
import { GROUPS, EVENTS, KIND, UNIT_WORD, PAY_TEXT, TL_LABEL, phase, quotaOf, waitRank, stOf, isCapped, feeOf, payState, paidSum, leadOf, batchRegs, mine, entryName, nameWidth, fmtMoney, fmtTime, fmtDT, fmtRange, norm, uid, splitNames, splitPairs, noticeParts } from './model.js';
import { getState, update, subscribe, resetDemo, DEMO, onUser, signIn, signOut } from './store.js';
import { applyChange } from './changes.js';
import { esc, $, $$, icon, toast, demoBar } from './ui.js';
import { mountChrome, setBanner as chromeBanner } from '../../site/chrome.js';
mountChrome({ page: 'reg' });
$('#main').classList.add('regmain');

const ME_KEY = 'jdb-reg-me';
// 示範模式輸入信箱代替登入；連資料庫時是 Google 登入的帳號
let me = DEMO ? (() => { try { return localStorage.getItem(ME_KEY) || ''; } catch (e) { return ''; } })() : '';
let authReady = DEMO;
let pendingSubmit = false; // 沒登入就按送出：登入完成後自動送出
// 分頁跟著網址的 #reg、#rec、#info
const hashTab = () => (['reg', 'rec', 'info'].includes(location.hash.slice(1)) ? location.hash.slice(1) : '');
let tab = hashTab(); // reg 我要報名 / rec 報名紀錄 / info 賽務資訊
let focus = '';     // 報名分頁：剛送出、要回報匯款的那一筆
let wiz = null;     // 新增報名的步驟與內容
let edit = null;    // 修改名單的內容
let menuOpen = false;
const open = new Set();   // 紀錄：展開「共同管理與修改紀錄」
const showEnt = new Set(); // 紀錄：展開「報名內容」（預設收起）
const pasteOpen = new Map(); // 貼上名單：key（隊伍 id 或 ev:項目）→ 貼上的文字
const payOpen = new Set(); // 已回報後再回報一筆
const payDraft = {}; // 匯款回報填到一半：別人的報名有變動、畫面重畫時保留
let qaQ = '';
const qaShow = new Set();
/** 目前畫面：報名分頁填表中是 wiz，紀錄分頁改名單是 edit；換到別的分頁再回來，填到一半的內容都還在 */
const view = () => (tab === 'reg' && wiz ? 'wiz' : tab === 'rec' && edit ? 'edit' : '');
// 填到一半的報名暫存在這個瀏覽器分頁（關掉分頁就清掉），去看其他頁面或重新整理都不會不見
const DRAFT = 'jdb-reg-draft';
let restored = false;
function saveDraft() { try { if (wiz) sessionStorage.setItem(DRAFT, JSON.stringify(wiz)); else sessionStorage.removeItem(DRAFT); } catch (e) { /* 無痕 */ } }
function loadDraft() { try { const w = JSON.parse(sessionStorage.getItem(DRAFT)); if (w && w.step && Array.isArray(w.groups) && (w.step !== 'fill' || w.cur)) { wiz = w; if (me) wiz.contact.email = me; } } catch (e) { /* 沒有暫存 */ } }
/** 把畫面上打到一半的內容存回 wiz、edit；light：正在打字，不處理隊長帶入隊員 */
function stash(light) {
  const v = view();
  if (v === 'edit') readGroup(edit, light);
  if (v !== 'wiz') return;
  if (wiz.step === 'fill') readGroup(wiz.cur, light);
  if (wiz.step === 'contact' && $('[data-c="name"]')) { wiz.contact.name = $('[data-c="name"]').value.trim(); wiz.contact.phone = $('[data-c="phone"]').value.trim(); }
  saveDraft();
}
const TABS = [['reg', '我要報名', 'edit'], ['rec', '報名紀錄', 'list'], ['info', '賽務資訊', 'info']];

const REQ = '<span class="req">*</span>';
/** 圓圈問號：滑鼠移上去或點一下出現說明 */
const qm = (label, html, cls = '') => `<span class="qm"><button type="button" class="qmb" data-qm aria-label="${esc(label)}">${icon('help')}</button><span class="qmp ${cls}" role="tooltip">${html}</span></span>`;
/** 停車證說明：用官網常見問題裡「停車證」那一題 */
const parkQm = s => { const x = (s.qa || []).find(q => /停車證/.test(q.q)); return x ? qm(x.q, `<b>${esc(x.q)}</b><ul class="qml">${x.a.split(/\n|(?<=。)/).map(t => t.trim().replace(/。$/, '')).filter(Boolean).map(t => `<li>${esc(t)}</li>`).join('')}</ul>`) : ''; };
const EV_FULL = { 男團: '大專男團', 女團: '大專女團', 社團: '社會組團體', 男單: '大專男單', 女單: '大專女單', 男雙: '大專男雙', 女雙: '大專女雙' };
/** 繳費證明預覽（格式同文件頁的繳費證明），帶入這次報名的項目與金額 */
function receiptQm(s, unit, f) {
  const it = f.items.filter(x => x.label !== '停車證'), pk = f.items.find(x => x.label === '停車證'), amt = it.reduce((a, x) => a + x.sum, 0), n = v => Number(v).toLocaleString('en-US');
  const d = (s.dates || [])[0] ? s.dates[0].split('-') : null;
  return qm('繳費證明預覽', `<span class="rcv"><span class="rcvi"><b>繳費證明</b><span>活動名稱：${esc(`${s.edition}${s.title}`)}全國大專校院桌球錦標賽</span><span>茲收到：${esc(unit || '')}</span><span>參賽項目：${it.map(x => EV_FULL[x.label]).join(', ')}</span><span>金額：新台幣 ${n(amt)} 元</span><span>停車證張數：${pk ? pk.n : 0} 張</span><span>總金額：新台幣 ${n(f.total)} 元</span><span>日期：${d ? `${d[1]}/${d[2]}/${d[0]}` : ''}</span><i>（主辦單位章）</i></span></span>
    <strong class="rcn">蓋的是主辦單位陽明交通大學女桌社的方章，不是校方印章。</strong><span class="small muted">有備註抬頭時，「茲收到」改用您的抬頭。</span>`, 'wide');
}
const certRow = q => `<div class="row"><span class="nw">繳費證明${q}</span><span class="small muted">需要時請在備註寫抬頭與統編</span></div>`;
const noteField = (attr, val) => `<label class="fld">備註<textarea ${attr} rows="2">${esc(val)}</textarea></label>`;

function render() {
  const st = getState(), s = st.settings;
  if (!authReady || (!DEMO && !st.loaded)) { $('#main').innerHTML = '<div class="panel"><p class="muted">讀取中。</p></div>'; return; }
  chromeBanner({ title: `${s.edition || ''}報名` });
  if (!tab) tab = me ? (mine(st, me).length ? 'rec' : 'reg') : 'reg';
  // 報名期間一進來就是報名表，不用先登入（送出時才登入）
  if (!restored) { restored = true; if (!wiz && phase(st) === 'open') loadDraft(); }
  if (tab === 'reg' && !wiz && !focus && phase(st) === 'open' && !leadsOf(st).length && (me || !DEMO)) startWiz();
  const nav = TABS.map(([k, t, ic]) => `<button class="${tab === k ? 'on' : ''}" data-tab="${k}">${icon(ic)}${t}</button>`).join('');
  let body;
  if (tab === 'info') body = `<div class="panel">${infoHtml(st)}</div>`;
  else if (!me && (DEMO || tab === 'rec')) body = loginView(tab);
  else if (tab === 'reg') body = wiz ? wizView(st) : regHome(st);
  else body = edit ? editView(st) : recView(st);
  const rep = me && mine(st, me).some(r => leadOf(st, r) === r && ['reported', 'mismatch'].includes(payState(st, r)));
  const demo = DEMO ? demoBar(`${me ? `<span class="small">${esc(me)}</span><button class="btn ghost sm" data-out>登出</button>` : ''}${me && rep ? '<button class="btn ghost sm" data-simrecv>模擬總務確認收到</button>' : ''}<button class="btn ghost sm" data-reset>重設示範資料</button>`) : '';
  $('#main').innerHTML = `<nav id="tabs" class="tabs rtabs">${nav}</nav><div class="rmain">${demo}${body}</div>`;
  saveDraft();
}

// ---------------- 登入 ----------------
function loginView(t) {
  if (!DEMO) return `<div class="panel narrow center"><h2>${t === 'rec' ? '報名紀錄' : '我要報名'}</h2><button class="btn" data-glogin>以 Google 帳號登入</button></div>`;
  return `<div class="panel narrow center"><h2>交大盃報名系統</h2>
    <p class="small">示範模式沒有真的 Google 登入，請輸入任一信箱代替；輸入 <b>contact1@example.com</b> 可以看到已經報名的單位。</p>
    <div class="row" style="justify-content:center"><input id="me" type="email" placeholder="你的 Google 帳號信箱" style="width:min(320px,100%)"><button class="btn" data-login>登入</button></div></div>`;
}
/** 登入後：還沒報名過就到報名分頁（render 會接著開新的表單或上次填到一半的） */
function afterLogin() { const st = getState(); focus = ''; if (mine(st, me).length) tab = 'rec'; else tab = 'reg'; }

// ---------------- 賽務資訊、Q&A ----------------
const WD = '日一二三四五六';
const dayText = d => { const x = new Date(`${d}T00:00`); return Number.isNaN(+x) ? d : `${x.getFullYear()}/${x.getMonth() + 1}/${x.getDate()}（${WD[x.getDay()]}）`; };
function infoHtml(st) {
  const s = st.settings, t = s.timeline || {};
  const md = v => fmtDT(v);
  const tl = [['open'], ['close'], ['waitMailStart', 'waitMailEnd', '寄候補信'], ['waitPayStart', 'waitPayEnd', '候補匯款'], ['editClose'], ['drawAt'], ['publish']];
  const lim = ev => { const c = s.events[ev], k = KIND[ev], a = []; if (k === 'team' && c.max) a.push(`每隊最多 ${c.max} 人`); if (c.nameMax) a.push(`隊名 ${c.nameMax} 字以內`); if (c.perUnitOk) a.push(`每校正取 ${c.perUnitOk} 名`); if (c.perUnit) a.push(`每單位最多 ${c.perUnit} ${UNIT_WORD[k]}`); return a.join('、'); };
  return `<h2>${esc(s.edition)}${esc(s.title)}</h2>
    <div class="info"><div><h3>比賽日期</h3><p>${s.dates.filter(Boolean).map(dayText).join('、')}</p>
      <h3>報名期程</h3><table class="list small"><tbody>${tl.map(([a, b, l]) => `<tr><td>${l || TL_LABEL[a]}</td><td>${b ? fmtRange(t[a], t[b]) : md(t[a])}</td></tr>`).join('')}</tbody></table></div>
    <div><h3>項目與費用</h3><table class="list small"><thead><tr><th>項目</th><th class="r">名額</th><th class="r">報名費</th><th>限制</th></tr></thead><tbody>${EVENTS.map(ev => { const c = s.events[ev]; return `<tr><td class="nowrap"><b>${ev}</b></td><td class="r nowrap">${c.quota ? `${c.quota} ${UNIT_WORD[KIND[ev]]}` : '不限'}</td><td class="r nowrap">${c.fee} 元／${UNIT_WORD[KIND[ev]]}</td><td>${lim(ev)}</td></tr>`; }).join('')}</tbody></table>
      <ul class="small rules"><li>單、雙打每人限報一項</li><li>停車證每張 ${s.parkingPrice} 元，可停一天</li><li>提交報名表並完成匯款回報，才算報名成功</li></ul></div></div>`;
}
const qaList = s => { const k = qaQ.trim(); return (s.qa || []).filter(x => !k || x.q.includes(k) || x.a.includes(k)); };
const qaItems = s => qaList(s).map(x => `<div class="qai ${qaShow.has(x.id) ? 'on' : ''}"><button class="qaq" data-qaq="${esc(x.id)}">${icon(qaShow.has(x.id) ? 'minus' : 'plus')}<span>${esc(x.q)}</span></button>${qaShow.has(x.id) ? `<div class="qaa">${esc(x.a).replace(/\n/g, '<br>')}${/繳費證明|收據/.test(x.q) ? '<div style="margin-top:6px"><a href="img/receipt-sample.png" target="_blank" rel="noopener">繳費證明範例</a></div>' : ''}</div>` : ''}</div>`).join('') || '<p class="muted small">找不到相關問題</p>';
function qaView(st) {
  const s = st.settings;
  return `<div class="panel"><h2>報名 Q&amp;A</h2><label class="sbox">${icon('search')}<input id="qaq" type="search" placeholder="搜尋問題" value="${esc(qaQ)}"></label><div class="qal">${qaItems(s)}</div>
    <p class="small muted" style="margin:12px 0 0">其他問題歡迎來信 <a href="https://mail.google.com/mail/?view=cm&amp;fs=1&amp;to=${encodeURIComponent(s.contactMail || '')}" target="_blank" rel="noopener">${esc(s.contactMail)}</a>，或<a href="${esc(s.fbUrl)}" target="_blank" rel="noopener">私訊臉書粉專</a>。</p></div>`;
}

// ---------------- 報名分頁 ----------------
const leadsOf = st => [...new Set(mine(st, me).map(r => leadOf(st, r)))].sort((a, b) => b.createdAt - a.createdAt);
/** 報名前可以先準備的資料與名單格式（和報名表的「貼上名單」吃同一種格式） */
function prepHtml(s) {
  const c = s.events, ex = t => `<code class="ex">${t}</code>`;
  const max = c.男團.max ? `，每隊最多 ${c.男團.max} 人` : '';
  return `<p class="small" style="margin:0 0 8px">可先把名單打成下方格式，報名時按 ${icon('paste')} 貼上，會自動分好欄位。</p>
    ${kv([['團體賽', `${ex(PASTE_PH.team)}<div class="small muted">姓名用空格隔開${max}</div>`], ['單打', `${ex(PASTE_PH.single)}<div class="small muted">姓名用空格隔開</div>`], ['雙打', `${ex(PASTE_PH.double)}<div class="small muted">隊友用空格，每組用頓號隔開</div>`],
      ['大專隊名', `${ex('陽明交大A')}<div class="small muted">學校名稱加一個字</div>`], ['社會組隊名', `${c.社團.nameMax || 6} 個中文字以內<div class="small muted">英文、數字兩個算一個字</div>`],
      ['聯絡人', 'Google 帳號、姓名、手機（選填）'], ['其他', '停車證張數；需要繳費證明時的抬頭與統編']])}`;
}
function regHome(st) {
  const ph = phase(st), t = st.settings.timeline;
  const add = ph === 'open' ? `<div class="row" style="margin-top:12px"><button class="btn ${focus ? 'ghost' : ''}" data-new>${icon('plus')}${leadsOf(st).length ? '新增其他報名' : '新增報名'}</button></div>` : '';
  const l = focus && st.regs[focus];
  if (l) return `<div class="panel"><h2>匯款回報</h2>${payBox(st, l)}</div>${add}`;
  const title = { open: '報名中', before: '尚未開放報名', edit: '報名已截止', closed: '名單修改已截止' }[ph];
  return `<div class="panel"><h2>${title}</h2><p class="small" style="margin:0">報名期間：${fmtRange(t.open, t.close)}</p>${ph === 'before' ? '' : `<p class="muted small" style="margin:4px 0 0">名單修改截止：${fmtDT(t.editClose)}</p>`}${add}</div>${ph === 'before' ? `<div class="panel"><h2>報名前準備</h2>${prepHtml(st.settings)}</div>` : ''}`;
}
/** 依項目列出名單；tagFn 回傳每筆後面的狀態標籤；只有一個項目的組別（社會組）不寫項目名稱 */
function roster(entries, tagFn = () => '') {
  const evs = EVENTS.filter(ev => entries.some(e => e.ev === ev)), one = evs.length === 1 && evs[0] === '社團';
  return evs.map(ev => {
    const list = entries.filter(e => e.ev === ev), team = KIND[ev] === 'team';
    return `<div class="rgr${one ? ' one' : ''}">${one ? '' : `<div class="rvh">${ev}</div>`}<div class="rvl">${list.map(e => (team
      ? `<div class="rvt"><b>${esc(e.name)}</b>${tagFn(e)}${e.coach || e.leader || e.captain ? `<div class="small muted">${[['教練', e.coach], ['領隊', e.leader], ['隊長', e.captain]].filter(x => x[1]).map(x => `${x[0]} ${esc(x[1])}`).join('　')}</div>` : ''}<div class="small">${esc((e.members || []).join('、'))}</div></div>`
      : `<span class="rvp">${esc(entryName(e))}${tagFn(e)}</span>`)).join('')}</div></div>`;
  }).join('');
}
function stTag(st, e) {
  const k = stOf(st, e);
  if (k === 'wait') return `<span class="st wait">${isCapped(st, e) ? '備取' : '候補'}第 ${waitRank(st, e)} 位</span>`;
  if (k === 'ok') return '<span class="st ok">正取</span>';
  return '';
}
const TIPS = `<ul class="tips"><li>請依<b>應匯款金額</b>匯款，再填寫上方的<b>匯款回報</b>。</li><li><b>提交報名表並完成匯款回報，才算報名成功</b>；有名額限制的項目依完成匯款回報的時間先後計算。</li><li>候補、備取的項目<b>不用先繳費</b>，遞補成功會寄信通知。</li></ul>`;
const kv = rows => `<table class="kv pay"><tbody>${rows.filter(Boolean).map(([k, v]) => `<tr><th>${k}</th><td>${v}</td></tr>`).join('')}</tbody></table>`;
/** 進度軸＋應匯款金額、成功報名項目、收款帳號＋匯款回報表單 */
function payBox(st, l) {
  const s = st.settings, f = feeOf(st, l), ps = payState(st, l), paid = paidSum(st, l);
  const stage = ps === 'received' ? 3 : ps === 'none' ? 1 : 2;
  // 只有現在這一步有顏色，其他灰色；做完的多一個勾。金額不符時退回匯款回報，用紅色；
  // 等對帳時不能寫「報名成功」，會被當成已經成功
  const at = ps === 'mismatch' ? 1 : stage;
  const prog = `<ol class="prog">${[['send', '送出報名'], ['bill', '匯款回報'], at === 2 ? ['clock', '等待大會<wbr>確認款項'] : ['okcircle', '大會收到款項＆<wbr>報名成功']].map(([ic, x], i) => `<li class="${i < at ? 'done' : i === at ? 'now' : ''}${i === 1 && ps === 'mismatch' ? ' warn' : ''}"${i === at ? ' aria-current="step"' : ''}><span>${icon(ic)}${i < at ? `<i>${icon('check')}</i>` : ''}</span><b>${x}</b></li>`).join('')}</ol>`;
  const promoted = batchRegs(st, l).flatMap(r => r.entries.filter(e => e.promotedAt && e.status !== 'out'));
  const items = f.items.map(x => `${x.label} ${x.n} ${x.unit}`).join('、') || '無'; // 含停車證
  // 候補、備取不用先繳費，另外列一行，才不會以為漏報
  const waits = EVENTS.map(ev => { const n = batchRegs(st, l).reduce((a, r) => a + r.entries.filter(e => e.ev === ev && stOf(st, e) === 'wait').length, 0); return n ? `${ev} ${n} ${UNIT_WORD[KIND[ev]]}` : ''; }).filter(Boolean).join('、');
  const wRow = waits && ['候補項目', `${waits}<span class="small muted">　不用先繳費</span>`];
  const acct = `${esc(s.bank.name)}（${esc(s.bank.code)}）<b>${esc(s.bank.account)}</b>`;
  // 金額不預填：讓報名者照實際匯出的填
  const form = `<div class="payform" data-pform="${esc(l.id)}"><label><span>匯款金額${REQ}</span><input type="number" min="1" data-pa="${esc(l.id)}" value="${esc(payDraft[`pa${l.id}`] || '')}"></label><label><span>匯款時間${REQ}</span><input type="datetime-local" data-pt="${esc(l.id)}" value="${esc(payDraft[`pt${l.id}`] || '')}"></label><label><span>帳號末五碼${REQ}</span><input inputmode="numeric" maxlength="5" data-pl="${esc(l.id)}" value="${esc(payDraft[`pl${l.id}`] || '')}"></label><button class="btn" data-pay="${esc(l.id)}">送出匯款回報</button></div>`;
  let body;
  if (ps === 'received') body = `<p class="okmsg">${icon('check')}款項已收到，報名成功</p>${kv([['已匯款', fmtMoney(paid)], ['成功報名項目', items], wRow])}${payOpen.has(l.id) ? form : ''}`;
  else if (ps === 'reported' && !payOpen.has(l.id)) body = `${kv([['已回報匯款', fmtMoney(paid)], ['繳費項目', items], wRow])}<button class="btn ghost sm" style="margin-top:10px" data-payagain="${esc(l.id)}">${icon('plus')}再回報一筆</button>`;
  else body = `${ps === 'mismatch' ? `<p class="warnmsg">大會備註：${esc((l.fin && l.fin.note) || '金額不符')}</p>` : ''}
    ${kv([['應匯款金額', `<b class="big">${fmtMoney(ps === 'none' ? f.total : f.total - paid)}</b>${ps !== 'none' ? `<span class="small muted">　應繳 ${fmtMoney(f.total)}，已回報 ${fmtMoney(paid)}</span>` : ''}`], ['繳費項目', items], wRow, ['收款帳號', acct]])}${form}${ps === 'none' ? TIPS : ''}`;
  // 報名成功後不再顯示進度
  return `${ps === 'received' ? '' : prog}${promoted.length && ps !== 'received' ? `<p class="warnmsg">${promoted.map(e => `${e.ev} ${esc(entryName(e))} 已遞補成功，請於 ${esc(fmtDT(e.payDue))} 前匯款`).join('<br>')}</p>` : ''}${body}`;
}

// ---------------- 紀錄分頁：每次送出一張卡（同一筆繳費） ----------------
function recView(st) {
  const s = st.settings, ph = phase(st), leads = leadsOf(st);
  const pn = s.payNotices || []; // 有報名過的帳號都看得到，不論繳費狀態
  const again = leads.map(l => `<button class="btn ghost sm" data-payagain="${esc(l.id)}">${leads.length > 1 ? `${esc([...new Set(batchRegs(st, l).map(r => r.unit))].join('、'))} ` : ''}匯款回報</button>`).join('');
  const notice = pn.length ? `<div class="panel noticep"><div class="row"><h3>${icon('bell')}不明款項公告</h3><span class="small">請匯款人回報末五碼與單位</span><span class="spacer"></span>${again}</div>${pn.map(x => { const n = noticeParts(x); return `<div class="nrow">${n.at ? `<b>${esc(n.amt)} 元</b><span>收到款項時間：${esc(n.at)}</span>` : `<span>${esc(x.text)}</span>`}<span class="muted">公告時間：${fmtTime(x.ts)}</span></div>`; }).join('')}</div>` : '';
  if (!leads.length) return `<div class="panel"><p class="muted" style="margin:0">這個帳號還沒有報名資料。</p></div>`;
  return notice + leads.map(l => recCard(st, l, ph)).join('');
}
function recCard(st, l, ph) {
  const s = st.settings, regs = batchRegs(st, l);
  const can = ph === 'open' || ph === 'edit';
  const tg = (on, k, id, t) => `<button class="tgl" data-${k}="${id}">${icon(on ? 'chevup' : 'chevdown')}${t}</button>`;
  const ent = showEnt.has(l.id) ? `<div class="sub">${regs.map(r => `<div class="grp"><div class="row"><span class="gtag">${GROUPS[r.group].name}</span>${r.group === 'S' ? '' : `<b>${esc(r.unit)}</b>`}<span class="spacer"></span>${can ? `<button class="btn ghost sm px" data-edit="${esc(r.id)}" aria-label="修改名單" title="修改名單">${icon('edit')}</button>` : ''}</div>
      ${roster(r.entries.filter(e => e.status !== 'out'), e => stTag(st, e))}</div>`).join('')}
    <div class="row small foot"><span class="nw">停車證${parkQm(s)}</span><button class="btn ghost sm" data-park="${esc(l.id)}|-1" ${l.parking ? '' : 'disabled'}>－</button><b>${l.parking || 0}</b> 張<button class="btn ghost sm" data-park="${esc(l.id)}|1">＋</button><span class="muted">${parkNote(s)}</span></div>
    ${l.note ? `<p class="small" style="margin:6px 0 0"><span class="muted">備註</span>　${esc(l.note)}</p>` : ''}</div>` : '';
  const owner = norm(l.owner || l.contact.email) === norm(me), eds = l.editors || [], logs = regs.flatMap(r => r.log).sort((a, b) => b.ts - a.ts);
  const more = open.has(l.id) ? `<div class="sub cols"><div><h3>${icon('user')}共同管理</h3><p class="small muted" style="margin:0 0 6px">可以一起修改名單、回報匯款、填線上點單。</p>
      <div class="chips">${eds.map(m => `<span class="chip">${esc(m)}${owner ? `<button class="x" data-ed-del="${esc(l.id)}|${esc(m)}" aria-label="移除">${icon('close')}</button>` : ''}</span>`).join('') || '<span class="small muted">尚未加入</span>'}</div>
      ${owner ? `<div class="row" style="margin-top:6px"><input type="email" placeholder="對方的 Google 帳號信箱" data-ed-new="${esc(l.id)}" style="flex:1;min-width:180px"><button class="btn ghost sm px" data-ed-add="${esc(l.id)}" aria-label="加入" title="加入">${icon('plus')}</button></div>` : ''}</div>
      <div><h3>${icon('list')}修改紀錄</h3><div class="small log">${logs.map(x => `<div>${fmtTime(x.ts)}　${esc(x.by)}　${esc(x.text)}</div>`).join('')}</div></div></div>` : '';
  return `<div class="panel bill"><div class="row" style="margin-bottom:10px"><h2 style="margin:0">${[...new Set(regs.map(r => r.unit).filter(Boolean))].map(esc).join('、') || '報名'}</h2>${regs.map(r => `<span class="gtag">${GROUPS[r.group].name}</span>`).join('')}<span class="spacer"></span><span class="small muted">${fmtTime(l.createdAt)} 送出</span></div>
    ${payBox(st, l)}
    <div class="tgls">${tg(showEnt.has(l.id), 'ent', l.id, '報名內容')}${tg(open.has(l.id), 'log', l.id, '共同管理與修改紀錄')}</div>${ent}${more}</div>`;
}
const parkNote = s => `（每張 ${s.parkingPrice} 元，可停一天）`;

// ---------------- 組別名單表單（新增報名與修改名單共用） ----------------
const blankTeam = ev => ({ id: uid(), ev, name: '', coach: '', leader: '', captain: '', members: [''], lineup: 'online' });
const blankInd = ev => ({ id: uid(), ev, players: KIND[ev] === 'double' ? ['', ''] : [''] });
/** 一個組別的空白名單：社會組直接給一隊，大專組各項目先收合 */
const blankGroup = (g, unit) => ({ group: g, unit: unit || '', entries: g === 'S' ? [blankTeam('社團')] : [] });

const PASTE_PH = { team: '王小明 李大華 陳一', single: '王小明 李大華 陳一', double: '王小明 李大華、陳一 林二' };
const pasteBtn = k => `<button class="btn ghost sm px" data-paste="${esc(k)}" aria-pressed="${pasteOpen.has(k)}" aria-label="貼上名單" title="貼上名單">${icon('paste')}</button>`;
const pasteBox = (k, kind) => (pasteOpen.has(k) ? `<div class="pastebox"><textarea data-ptext="${esc(k)}" rows="2" placeholder="${PASTE_PH[kind]}">${esc(pasteOpen.get(k))}</textarea><button class="btn sm" data-parse="${esc(k)}">解析</button></div>` : '');
/** 貼上的名單填進表單：團體賽填隊員；個人賽每人（每組）一筆。加在已經填的後面，可以分多次貼 */
function parsePaste(g, k) {
  const text = pasteOpen.get(k) || '', s = getState().settings;
  if (!k.startsWith('ev:')) {
    const e = g.entries.find(x => x.id === k); if (!e) return;
    const names = splitNames(text), max = s.events[e.ev].max || 9;
    if (!names.length) { toast('沒有讀到姓名'); return; }
    const had = e.members.filter(Boolean), add = [...new Set(names)].filter(n => !had.includes(n)), dup = names.length - add.length;
    if (had.length + add.length > max) { toast(`隊員最多 ${max} 人，加上去會有 ${had.length + add.length} 人`); return; }
    e.members = [...had, ...add]; if (e.members.length < max) e.members.push('');
    pasteOpen.set(k, ''); toast(`加入 ${add.length} 位隊員${dup ? `，${dup} 位重複略過` : ''}`); return;
  }
  const ev = k.slice(3), dbl = KIND[ev] === 'double', c = s.events[ev];
  const all = dbl ? splitPairs(text) : splitNames(text).map(n => [n]);
  if (!all.length) { toast('沒有讀到姓名'); return; }
  const keep = g.entries.filter(e => e.ev !== ev || e.players.some(Boolean));
  // 已經填過的（同一人、同一組）略過，其他加在後面
  const kk = a => a.filter(Boolean).slice().sort().join('/'), seen = new Set(keep.filter(e => e.ev === ev).map(e => kk(e.players)));
  const rows = all.filter(r => !seen.has(kk(r)) && seen.add(kk(r))), dup = all.length - rows.length;
  const have = keep.filter(e => e.ev === ev).length, max = c.perUnit || 99;
  if (have + rows.length > max) { toast(`${ev}每單位最多 ${max} ${UNIT_WORD[KIND[ev]]}`); return; }
  g.entries = keep.concat(rows.map(r => ({ ...blankInd(ev), players: dbl ? [r[0] || '', r.slice(1).join(' ')] : [r[0]] })));
  const bad = dbl ? rows.filter(r => r.length !== 2).length : 0;
  pasteOpen.set(k, '');
  toast(`加入 ${rows.length} ${UNIT_WORD[KIND[ev]]}${bad ? `，其中 ${bad} 組不是兩人，請修改` : ''}${dup ? `，${dup} ${UNIT_WORD[KIND[ev]]}重複略過` : ''}`);
}

const memsHtml = e => { const mem = e.members.length ? e.members : [''], max = getState().settings.events[e.ev].max; return `${mem.map((m, i) => `<input data-f="m${i}" value="${esc(m)}" placeholder="隊員 ${i + 1}">`).join('')}${!max || mem.length < max ? `<button class="btn ghost sm addone" data-add-mem="${esc(e.id)}" aria-label="再加一位" title="再加一位">${icon('plus')}</button>` : ''}`; };
/** 各項目目前填了幾隊、幾人、幾組（隨輸入更新） */
const cntOf = (d, ev) => d.entries.filter(e => e.ev === ev && (e.members ? e.name || e.members.some(Boolean) : e.players.some(Boolean))).length;
const cntPill = (d, ev) => { const n = cntOf(d, ev); return `<span class="cnt ${n ? 'on' : ''}" data-cnt="${ev}">${n} ${UNIT_WORD[KIND[ev]]}</span>`; };
function drawCnt() { const d = cur(); if (d) $$('[data-cnt]').forEach(el => { const n = cntOf(d, el.dataset.cnt); el.textContent = `${n} ${UNIT_WORD[KIND[el.dataset.cnt]]}`; el.classList.toggle('on', !!n); }); }

function groupForm(st, d, r) {
  const s = st.settings;
  const tag = e => { const o = r && r.entries.find(x => x.id === e.id); if (!o) return ''; const k = stOf(st, o); return k === 'wait' ? `<span class="st wait">${isCapped(st, o) ? '備取' : '候補'}第 ${waitRank(st, o)} 位</span>` : k === 'unpaid' ? '<span class="st unpaid">待匯款</span>' : '<span class="st ok">正取</span>'; };
  const teamBox = (e, k) => {
    const c = s.events[e.ev];
    return `<div class="ebox team" data-eid="${esc(e.id)}"><button class="btn ghost sm danger px edel" data-del-entry="${esc(e.id)}" aria-label="移除" title="移除">${icon('trash')}</button>${tag(e) ? `<div style="margin-bottom:6px">${tag(e)}</div>` : ''}
      <div class="grid4"><label><span>隊名${REQ}</span><input data-f="name" value="${esc(e.name)}" placeholder="${d.group === 'S' ? `${c.nameMax || 6} 字以內` : `${esc(d.unit || '陽明交大')}A`}"></label><label>教練<input data-f="coach" value="${esc(e.coach)}"></label><label>領隊<input data-f="leader" value="${esc(e.leader)}"></label><label>隊長<input data-f="captain" value="${esc(e.captain)}"></label></div>
      <div class="small muted row" style="margin-top:4px;gap:6px">隊員${REQ}${pasteBtn(e.id)}</div>${pasteBox(e.id, 'team')}
      <div class="mems">${memsHtml(e)}</div></div>`;
  };
  const indRow = e => `<div class="ind" data-eid="${esc(e.id)}">${e.players.map((p, i) => `<input data-f="p${i}" value="${esc(p)}" placeholder="${e.players.length > 1 ? `選手 ${i + 1}` : '選手姓名'}">`).join('<span class="muted">/</span>')}${tag(e)}<button class="indx" data-del-entry="${esc(e.id)}" aria-label="移除" title="移除">${icon('close')}</button></div>`;
  const addBtn = (ev, t) => `<button class="btn ghost sm px" data-add-entry="${ev}" aria-label="${t}" title="${t}">${icon('plus')}</button>`;
  if (d.group === 'S') {
    const list = d.entries.filter(e => e.ev === '社團'), q = quotaOf(st, '社團');
    return `<div class="evh">${cntPill(d, '社團')}${q.full ? '<span class="avail full">已額滿，將列入候補</span>' : ''}</div>${list.map((e, k) => teamBox(e, k)).join('')}${addBtn('社團', '再報名一隊')}`;
  }
  const evBlock = ev => {
    const c = s.events[ev], list = d.entries.filter(e => e.ev === ev), q = quotaOf(st, ev), team = KIND[ev] === 'team', u = UNIT_WORD[KIND[ev]];
    const max = team ? 99 : c.perUnit || 99;
    if (!list.length) return `<div class="evcard shut"><button class="evh" data-add-entry="${ev}"><b>${ev}</b>${q.full ? '<span class="avail full">已額滿，將列入候補</span>' : ''}<span class="spacer"></span>${icon('chevdown')}</button></div>`;
    return `<div class="evcard"><div class="evh"><b>${ev}</b>${cntPill(d, ev)}${team ? '' : pasteBtn(`ev:${ev}`)}${q.full ? '<span class="avail full">已額滿，將列入候補</span>' : ''}</div>
      ${team ? '' : pasteBox(`ev:${ev}`, KIND[ev])}${team ? list.map(teamBox).join('') : ''}
      ${team ? addBtn(ev, '再報名一隊') : `<div class="inds">${list.map(indRow).join('')}${list.length < max ? addBtn(ev, `再加一${u}`) : `<span class="small muted">已達每單位上限 ${max} ${u}</span>`}</div>`}</div>`;
  };
  return `<label style="max-width:320px"><span>學校${REQ}</span><input data-top="unit" value="${esc(d.unit)}" ${r ? 'disabled' : ''}></label>
    <div class="evcards">${GROUPS[d.group].events.map(evBlock).join('')}</div>`;
}
/** 表單輸入存回 d（d.entries 直接修改） */
function readGroup(d, light) {
  const u = $('[data-top="unit"]'); if (u && !u.disabled) d.unit = u.value.trim();
  $$('[data-eid]').forEach(box => {
    const e = d.entries.find(x => x.id === box.dataset.eid); if (!e) return;
    const oldCap = e.captain;
    if (e.members) e.members = [];
    $$('[data-f]', box).forEach(inp => {
      const f = inp.dataset.f, v = inp.value.trim();
      if (/^m\d+$/.test(f)) e.members[Number(f.slice(1))] = v;
      else if (/^p\d$/.test(f)) e.players[Number(f[1])] = v;
      else if (!(light && f === 'captain')) e[f] = v;
    });
    if (light) return;
    // 隊長填好後自動放進隊員（之後可以自己刪掉）
    if (e.members && e.captain && e.captain !== oldCap && !e.members.includes(e.captain)) {
      const i = oldCap ? e.members.indexOf(oldCap) : -1;
      if (i >= 0) e.members[i] = e.captain; else { const j = e.members.findIndex(x => !x); if (j === 0 && e.members.length === 1) e.members[0] = e.captain; else e.members.unshift(e.captain); }
      if (!e.members.some(x => !x) && e.members.length < (getState().settings.events[e.ev].max || 9)) e.members.push('');
    }
  });
  // 社會組沒有單位欄，以第一隊的隊名當單位
  if (d.group === 'S' && !d.rid) { const t = d.entries.find(e => e.ev === '社團' && e.name); d.unit = t ? t.name : ''; }
}
/** 送出前：去掉沒填的個人賽空格、隊員空格 */
const cleaned = d => d.entries.map(e => (e.members ? { ...e, members: e.members.filter(Boolean) } : { ...e })).filter(e => (KIND[e.ev] === 'team' ? e.name || e.members.length : e.players.some(Boolean)));
function checkGroup(st, d) {
  const s = st.settings;
  const list = cleaned(d);
  if (d.group !== 'S' && !d.unit) return '請填寫學校';
  if (!list.length) return '請至少報名一個項目';
  for (const e of list) {
    if (KIND[e.ev] === 'team') {
      const c = s.events[e.ev];
      if (!e.name) return `${e.ev}：請填寫隊名`;
      if (d.group === 'S' && c.nameMax && nameWidth(e.name) > c.nameMax) return `${e.ev}：隊名限 ${c.nameMax} 個中文字以內，英文、數字兩個算一個字`;
      if (d.group !== 'S' && (!e.name.startsWith(d.unit) || [...e.name].length > [...d.unit].length + 1)) return `${e.ev}：隊名為學校名稱加上一個字，例如${d.unit}A`;
      if (!e.members.length) return `${e.ev} ${e.name}：請填寫隊員`;
      if ((c.min && e.members.length < c.min) || (c.max && e.members.length > c.max)) return `${e.ev} ${e.name}：隊員${c.min ? ` ${c.min}～` : '最多 '}${c.max} 人，目前 ${e.members.length} 人`;
      const dup = e.members.find((x, i) => e.members.indexOf(x) !== i); if (dup) return `${e.ev} ${e.name}：隊員 ${dup} 重複`;
    } else if (e.players.some(p => !p)) return `${e.ev}：雙打兩位選手都要填`;
  }
  // 個人賽：單、雙打每人限報一項（含同校其他人送出的報名）
  const seen = new Map(), add = (n, ev) => { if (!seen.has(n)) seen.set(n, []); seen.get(n).push(ev); };
  list.filter(e => KIND[e.ev] !== 'team').forEach(e => e.players.forEach(p => add(p, e.ev)));
  Object.values(st.regs).filter(r => r.id !== d.rid && r.group === d.group && r.unit === d.unit).forEach(r => r.entries.filter(e => e.status !== 'out' && KIND[e.ev] !== 'team').forEach(e => e.players.forEach(p => add(p, e.ev))));
  for (const [n, evs] of seen) if (evs.length > 1) return `${n} 已報名${evs[0]}，單、雙打每人限報一項`;
  return '';
}

// ---------------- 新增報名（逐步） ----------------
let prepOpen = false; // 填表第一頁的「報名前準備」展開了沒
function startWiz() { wiz = { step: 'contact', contact: { name: '', email: me, phone: '' }, groups: [], cur: null, parking: 0, note: '' }; }
const leftGroups = () => Object.keys(GROUPS).filter(g => !wiz.groups.some(x => x.group === g));
const gCards = gs => gs.map(g => `<button class="gopt" data-gpick="${g}"><b>${GROUPS[g].name}</b><span class="small muted">${GROUPS[g].events.join('、')}</span></button>`).join('');
function wizView(st) {
  const s = st.settings, w = wiz;
  let body = '';
  if (w.step === 'contact') {
    // 第一頁：聯絡人與要報名的組別放一起，點組別就進到名單；從確認頁回來改聯絡人時只有聯絡人
    const mail = w.contact.email ? `<label><span>聯絡人 email${REQ}</span><input value="${esc(w.contact.email)}" disabled></label>` : `<div class="fcol"><span>聯絡人 email${REQ}</span><button class="btn ghost" data-glogin>以 Google 帳號登入</button></div>`;
    body = `<details class="afold prep0" data-prep ${prepOpen ? 'open' : ''}><summary><b>報名前準備</b>${icon('chevdown')}</summary><div class="afb">${prepHtml(s)}</div></details>
      <h3>${w.groups.length ? '' : '1. '}聯絡人資訊</h3><div class="grid4"><label><span>聯絡人姓名${REQ}</span><input data-c="name" value="${esc(w.contact.name)}"></label>${mail}<label>手機<input data-c="phone" value="${esc(w.contact.phone)}" inputmode="tel"></label></div>
      <p class="small muted"><b>聯絡人 email</b> 預設擁有隊伍<b>點單填寫權限</b>，也可以加入其他共同編輯的帳號。</p>
      ${w.groups.length ? '' : `<hr class="wsep"><h3>2. 要報名的組別</h3><div class="gpick">${gCards(leftGroups())}</div>`}
      <div class="row">${mine(st, me).length ? `<button class="btn ghost" data-wcancel>取消</button>` : ''}<span class="spacer"></span>${w.groups.length ? '<button class="btn" data-wnext="contact">下一步</button>' : ''}</div>`;
  } else if (w.step === 'pick') {
    body = `<h3>我要報名</h3><div class="gpick">${gCards(leftGroups())}</div><div class="row"><button class="btn ghost" data-wback>上一步</button></div>`;
  } else if (w.step === 'fill') {
    body = `<h3>${GROUPS[w.cur.group].name}</h3>${groupForm(st, w.cur, null)}
      <div class="row" style="margin-top:12px"><button class="btn ghost" data-wback>上一步</button><span class="spacer"></span><button class="btn" data-wnext="fill">下一步</button></div>`;
  } else if (w.step === 'more') {
    body = `<h3>還要報名其他組別嗎？</h3><div class="gpick">${gCards(leftGroups())}<button class="gopt" data-wnone><b>不用</b></button></div>`;
  } else if (w.step === 'review') {
    // 每校正取上限以外的直接備取，不計入應繳
    const capped = new Set();
    w.groups.forEach(x => { const n = {}; x.entries.forEach(e => { const c = s.events[e.ev]; n[e.ev] = (n[e.ev] || 0) + 1; if (c.perUnitOk && x.unit !== s.hostUnit && n[e.ev] > c.perUnitOk) capped.add(e.id); }); });
    const tmp = { id: '_new', entries: [], parking: w.parking };
    w.groups.forEach(x => tmp.entries.push(...x.entries.map(e => ({ ...e, status: capped.has(e.id) || quotaOf(st, e.ev).full ? 'out' : 'in' }))));
    const f = feeOf(st, tmp);
    const tag = e => (capped.has(e.id) ? '<span class="st wait">備取</span>' : quotaOf(st, e.ev).full ? '<span class="st wait">已額滿，列入候補</span>' : '');
    const cnt = EVENTS.map(ev => { const n = tmp.entries.filter(e => e.ev === ev).length; return n ? `${ev} ${n} ${UNIT_WORD[KIND[ev]]}` : ''; }).filter(Boolean).join('、');
    const pen = (k, v, t) => `<button class="btn ghost sm px" data-${k}="${v}" aria-label="${t}" title="${t}">${icon('edit')}</button>`;
    const blk = (title, btns, inner) => `<section class="rvb"><div class="rvbh"><h4>${title}</h4><span class="spacer"></span>${btns}</div>${inner}</section>`;
    body = `<h3>請確認報名內容</h3><p class="small muted" style="margin:0 0 10px">${cnt}</p>
      ${blk('聯絡人', pen('wgo', 'contact', '修改聯絡人'), kv([['姓名', esc(w.contact.name)], ['email', esc(w.contact.email)], w.contact.phone && ['手機', esc(w.contact.phone)]]))}
      ${w.groups.map((x, i) => blk(`${GROUPS[x.group].name}${x.group === 'S' ? '' : `　${esc(x.unit)}`}`, `${pen('wedit', i, '修改')}<button class="btn ghost sm danger px" data-wdel="${i}" aria-label="刪除" title="刪除">${icon('trash')}</button>`, roster(x.entries, tag))).join('')}
      ${leftGroups().length ? `<button class="btn ghost sm" data-wmore style="margin:4px 0 16px">${icon('plus')}報名其他組別</button>` : ''}
      ${blk('停車證與繳費證明', '', `<div class="row"><span class="nw">停車證${parkQm(s)}</span><input type="number" min="0" max="20" data-wpark value="${w.parking}" style="width:70px" aria-label="停車證張數">張<span class="small muted">${parkNote(s)}</span></div>
        ${certRow(receiptQm(s, w.groups.length ? w.groups[0].unit : '', f))}${noteField('data-wnote', w.note)}`)}
      ${blk('應繳金額', '', `<table class="list fee" style="max-width:420px"><tbody>${f.items.map(x => `<tr><td>${x.label}</td><td class="r">${x.n} ${x.unit} × ${x.price.toLocaleString('en-US')}</td><td class="r">${x.sum.toLocaleString('en-US')}</td></tr>`).join('')}<tr class="tot"><td>應繳合計</td><td></td><td class="r">${fmtMoney(f.total)}</td></tr></tbody></table>`)}
      <div class="row" style="margin-top:12px"><button class="btn ghost" data-wback>上一步</button><span class="spacer"></span><button class="btn" data-wsubmit>${icon('check')}${me ? '確認送出' : '以 Google 帳號登入並送出'}</button></div>`;
  }
  return `<div class="wizp">${body}</div>`;
}
/** 讀聯絡人欄位；沒填姓名就提醒並停在這一頁 */
function readContact() {
  stash();
  if (wiz.contact.name) return true;
  toast('請填寫聯絡人姓名'); $('[data-c="name"]').focus(); return false;
}
function wizNext(step) {
  const st = getState(), w = wiz;
  if (step === 'contact') {
    if (!readContact()) return;
    w.step = 'review';
  } else if (step === 'fill') {
    readGroup(w.cur);
    const err = checkGroup(st, w.cur); if (err) return toast(err);
    const g = { group: w.cur.group, unit: w.cur.unit, entries: cleaned(w.cur) };
    if (w.curIdx >= 0) w.groups[w.curIdx] = g; else w.groups.push(g);
    const back = w.curIdx >= 0; w.cur = null;
    w.step = back || !leftGroups().length ? 'review' : 'more';
  }
  render(); scrollTo(0, 0);
}
function pickGroup(g) {
  if (wiz.step === 'contact' && !readContact()) return;
  const w = wiz, prevUnit = (w.groups.find(x => x.group !== 'S') || {}).unit || '';
  w.cur = blankGroup(g, g === 'S' ? '' : prevUnit); w.curIdx = -1; w.step = 'fill';
  render(); scrollTo(0, 0);
}
function wizBack() {
  const w = wiz;
  if (w.step === 'pick') w.step = w.groups.length ? 'review' : 'contact';
  else if (w.step === 'fill') { readGroup(w.cur); w.step = w.curIdx >= 0 ? 'review' : w.groups.length ? 'more' : 'contact'; }
  else if (w.step === 'review') w.step = leftGroups().length ? 'more' : 'contact';
  render(); scrollTo(0, 0);
}
function wizSubmit() {
  const w = wiz, p = $('[data-wpark]'); if (p) w.parking = Math.max(0, Number(p.value) || 0);
  if (!w.groups.length) return toast('還沒有填任何組別');
  if (!me) { pendingSubmit = true; signIn(); return; }
  let bid = '';
  update(n => {
    w.groups.forEach((g, i) => {
      const id = uid(), now = Date.now(); bid = bid || id;
      n.regs[id] = { id, bid, group: g.group, unit: g.unit, contact: { ...w.contact }, editors: [], parking: 0, note: w.note.trim(), createdAt: now + i, updatedAt: now, entries: [], pays: [], log: [] };
      applyChange(n, id, { entries: g.entries, parking: i === 0 ? w.parking : 0 }, me);
      // 同一次送出只記一筆
      n.regs[id].log = i ? [] : [{ ts: now, by: me, text: `送出報名（${w.groups.map(x => GROUPS[x.group].name).join('、')}）` }];
    });
  });
  wiz = null; focus = bid; render(); scrollTo(0, 0);
  toast('已送出報名');
}

// ---------------- 修改名單（一個組別） ----------------
function startEdit(r) {
  const entries = JSON.parse(JSON.stringify(r.entries.filter(e => e.status !== 'out')));
  edit = { rid: r.id, group: r.group, unit: r.unit, entries, note: r.note || '' };
  tab = 'rec';
}
function editView(st) {
  const r = st.regs[edit.rid];
  return `<div class="wizp"><div class="row"><span class="gtag">${GROUPS[r.group].name}</span><h2 style="margin:0">修改名單</h2><span class="spacer"></span><button class="btn ghost sm" data-ecancel>取消</button></div>
    ${groupForm(st, edit, r)}
    <div style="margin-top:14px">${certRow(receiptQm(st.settings, r.unit, feeOf(st, r)))}</div>${noteField('data-enote', edit.note)}
    <div class="row" style="margin-top:12px"><span class="spacer"></span><button class="btn" data-esave>${icon('check')}儲存修改</button></div></div>`;
}
function editSave() {
  readGroup(edit);
  const st = getState(), err = checkGroup(st, edit); if (err) return toast(err);
  if (phase(st) !== 'open' && phase(st) !== 'edit') { toast('名單修改已截止'); edit = null; render(); return; }
  const chg = { entries: cleaned(edit) }, note = edit.note.trim();
  let lines = [];
  update(n => { const r = n.regs[edit.rid]; lines = applyChange(n, edit.rid, chg, me); if ((r.note || '') !== note) { const r0 = r.note || '（空白）'; r.note = note; r.log.push({ ts: Date.now(), by: me, text: `備註「${r0}」改為「${note}」` }); lines.push('備註'); } });
  toast(lines.length ? '已儲存修改' : '沒有修改');
  edit = null; render();
}

// ---------------- 事件 ----------------
const cur = () => (view() === 'wiz' ? wiz.cur : view() === 'edit' ? edit : null);
const go = t => { stash(); tab = t; menuOpen = false; history.replaceState(null, '', `#${t}`); render(); scrollTo(0, 0); };
// 從官網頁首選單換分頁（同一頁只改 #）
addEventListener('hashchange', () => { const t = hashTab(); if (t && t !== tab) { stash(); tab = t; render(); scrollTo(0, 0); } });
document.addEventListener('click', ev => {
  const q = ev.target.closest('[data-qm]');
  $$('.qm.on').forEach(x => { if ((!q || x !== q.parentElement) && !ev.target.closest('.qmp')) x.classList.remove('on'); });
  if (q) { q.parentElement.classList.toggle('on'); return; }
  if (menuOpen && !ev.target.closest('.hwrap')) { menuOpen = false; render(); }
  const b = ev.target.closest('button'); if (!b) return;
  const d = b.dataset;
  if ('login' in d) { const v = $('#me').value.trim(); if (!/^\S+@\S+\.\S+$/.test(v)) { toast('請輸入信箱'); return; } me = v; try { localStorage.setItem(ME_KEY, me); } catch (e) { /* 無痕 */ } afterLogin(); render(); }
  else if ('glogin' in d) signIn();
  else if ('out' in d && !DEMO) { signOut(); focus = ''; wiz = null; edit = null; tab = 'reg'; }
  else if ('out' in d) { me = ''; try { localStorage.removeItem(ME_KEY); } catch (e) { /* 無痕 */ } focus = ''; wiz = null; edit = null; tab = 'reg'; render(); }
  else if ('reset' in d && DEMO) { if (confirm('重設示範資料？你在示範模式輸入的內容會清掉。')) { resetDemo(); focus = ''; wiz = null; edit = null; toast('已重設示範資料'); } }
  else if (d.tab) go(d.tab);
  else if ('menu' in d) { menuOpen = !menuOpen; render(); }
  else if (d.ent) { showEnt.has(d.ent) ? showEnt.delete(d.ent) : showEnt.add(d.ent); render(); }
  else if (d.qaq) { qaShow.has(d.qaq) ? qaShow.delete(d.qaq) : qaShow.add(d.qaq); $('.qal').innerHTML = qaItems(getState().settings); }
  else if ('new' in d) { startWiz(); focus = ''; tab = 'reg'; render(); scrollTo(0, 0); }
  else if (d.wnext) wizNext(d.wnext);
  else if ('wback' in d) wizBack();
  else if ('wmore' in d) { wiz.step = 'pick'; render(); scrollTo(0, 0); }
  else if (d.gpick) pickGroup(d.gpick);
  else if ('wnone' in d) { wiz.step = 'review'; render(); scrollTo(0, 0); }
  else if ('wcancel' in d) { wiz = null; render(); }
  else if (d.payagain) { payOpen.add(d.payagain); render(); const f = $(`[data-pform="${d.payagain}"]`); if (f) { f.scrollIntoView({ block: 'center', behavior: 'smooth' }); $('input', f).focus({ preventScroll: true }); } }
  else if ('simrecv' in d && DEMO) { update(n => mine(n, me).forEach(r => { if (leadOf(n, r) === r && ['reported', 'mismatch'].includes(payState(n, r))) { r.fin = { state: 'received', at: Date.now(), by: 'finance@example.com' }; r.log.push({ ts: Date.now(), by: 'finance@example.com', text: '總務確認已收到款項' }); } })); toast('已模擬總務確認收到款項'); }
  else if (d.wgo) { wiz.step = d.wgo; render(); scrollTo(0, 0); }
  else if (d.wedit) { const i = Number(d.wedit), g = wiz.groups[i]; wiz.cur = { ...g, entries: JSON.parse(JSON.stringify(g.entries)) }; wiz.curIdx = i; wiz.step = 'fill'; render(); scrollTo(0, 0); }
  else if (d.wdel) { if (confirm('刪除這個組別的報名內容？')) { wiz.groups.splice(Number(d.wdel), 1); wiz.step = wiz.groups.length ? 'review' : 'pick'; render(); } }
  else if ('wsubmit' in d) wizSubmit();
  else if (d.edit) { startEdit(getState().regs[d.edit]); render(); scrollTo(0, 0); }
  else if ('ecancel' in d) { edit = null; render(); }
  else if ('esave' in d) editSave();
  else if (d.addEntry) { const g = cur(); readGroup(g); const ne = KIND[d.addEntry] === 'team' ? blankTeam(d.addEntry) : blankInd(d.addEntry); g.entries.push(ne); render(); const f1 = $(`[data-eid="${ne.id}"] input`); if (f1) f1.focus(); }
  else if (d.delEntry) { const g = cur(); readGroup(g); g.entries = g.entries.filter(e => e.id !== d.delEntry); render(); }
  else if (d.paste) { const g = cur(); readGroup(g); pasteOpen.has(d.paste) ? pasteOpen.delete(d.paste) : pasteOpen.set(d.paste, ''); render(); const t = $(`[data-ptext="${CSS.escape(d.paste)}"]`); if (t) t.focus(); }
  else if (d.parse) { const g = cur(); readGroup(g); parsePaste(g, d.parse); render(); }
  else if (d.addMem) { const g = cur(); readGroup(g); const e = g.entries.find(x => x.id === d.addMem); e.members.push(''); render(); const box = $(`[data-eid="${d.addMem}"]`); const ins = $$('[data-f^="m"]', box); ins[ins.length - 1].focus(); }
  else if (d.park) { const [rid, k] = d.park.split('|'); update(n => { const r = n.regs[rid]; const v = Math.max(0, (r.parking || 0) + Number(k)); r.log.push({ ts: Date.now(), by: me, text: `停車證 ${r.parking || 0} 張改為 ${v} 張` }); r.parking = v; }); }
  else if (d.pay) {
    const rid = d.pay, a = Number($(`[data-pa="${rid}"]`).value), t = $(`[data-pt="${rid}"]`).value, l5 = $(`[data-pl="${rid}"]`).value.trim();
    if (!a || !t || !/^\d{5}$/.test(l5)) { toast('請填寫匯款金額、匯款時間與帳號末五碼'); return; }
    payOpen.delete(rid);
    ['pa', 'pt', 'pl'].forEach(k => delete payDraft[k + rid]);
    update(n => { const r = n.regs[rid]; r.pays.push({ amount: a, time: t, last5: l5, ts: Date.now() }); r.log.push({ ts: Date.now(), by: me, text: `回報匯款 ${a} 元` }); });
    toast('已回報匯款，等待總務對帳');
  }
  else if (d.edAdd) { const inp = $(`[data-ed-new="${d.edAdd}"]`), v = inp.value.trim(); if (!/^\S+@\S+\.\S+$/.test(v)) { toast('請輸入信箱'); return; } update(n => { batchRegs(n, n.regs[d.edAdd]).forEach((r, i) => { if (!r.editors.some(x => norm(x) === norm(v))) { r.editors.push(v); if (!i) r.log.push({ ts: Date.now(), by: me, text: `加入共同管理 ${v}` }); } }); }); }
  else if (d.edDel) { const [rid, m] = d.edDel.split('|'); update(n => { batchRegs(n, n.regs[rid]).forEach((r, i) => { r.editors = r.editors.filter(x => x !== m); if (!i) r.log.push({ ts: Date.now(), by: me, text: `移除共同管理 ${m}` }); }); }); }
  else if (d.log) { open.has(d.log) ? open.delete(d.log) : open.add(d.log); render(); }
});
document.addEventListener('toggle', ev => { if (ev.target.matches && ev.target.matches('[data-prep]')) prepOpen = ev.target.open; }, true);
document.addEventListener('input', ev => {
  if (view() && ev.target.closest('#main')) { stash(true); drawCnt(); }
  if (ev.target.id === 'qaq') { qaQ = ev.target.value; $('.qal').innerHTML = qaItems(getState().settings); }
  const pk = ['pa', 'pt', 'pl'].find(k => ev.target.dataset && ev.target.dataset[k]); if (pk) payDraft[pk + ev.target.dataset[pk]] = ev.target.value;
  if (ev.target.matches('[data-ptext]')) pasteOpen.set(ev.target.dataset.ptext, ev.target.value);
  if (ev.target.matches('[data-wnote]') && wiz) wiz.note = ev.target.value;
  if (ev.target.matches('[data-enote]') && edit) edit.note = ev.target.value;
});
document.addEventListener('change', ev => {
  if (ev.target.matches('[data-f="captain"]') && cur()) {
    // 只換隊員那一塊，不整頁重畫（不然同時按下的按鈕會沒反應）
    const box = ev.target.closest('[data-eid]'), g = cur(); readGroup(g); saveDraft();
    const e = g.entries.find(x => x.id === box.dataset.eid), m = $('.mems', box); if (e && m) m.innerHTML = memsHtml(e);
    drawCnt(); return;
  }
  if (ev.target.matches('[data-wpark]') && wiz) { wiz.parking = Math.max(0, Number(ev.target.value) || 0); render(); }
});
document.addEventListener('keydown', ev => {
  if (ev.key === 'Enter' && ev.target.id === 'me') $('[data-login]').click();
  if (ev.key === 'Escape' && menuOpen) { menuOpen = false; render(); }
  // 個人賽按 Enter：跳到下一格，最後一格就再加一筆
  if (ev.key === 'Enter' && !ev.isComposing && /^p\d$/.test(ev.target.dataset.f || '')) { ev.preventDefault(); const box = ev.target.closest('.inds'), ins = $$('input', box), i = ins.indexOf(ev.target); if (ins[i + 1]) ins[i + 1].focus(); else { const add = $('[data-add-entry]', box); if (add) add.click(); } return; }
  // 隊員欄按 Enter：跳到下一格，最後一格就再加一格
  if (ev.key === 'Enter' && !ev.isComposing && /^m\d+$/.test(ev.target.dataset.f || '')) { ev.preventDefault(); const box = ev.target.closest('[data-eid]'); const ins = $$('[data-f^="m"]', box); const i = ins.indexOf(ev.target); if (ins[i + 1]) ins[i + 1].focus(); else { const add = $('[data-add-mem]', box); if (add) add.click(); } }
});
// 填表時不要被其他分頁的資料更新重畫打斷
// 有人在打字時先不重畫（其他人報名也會觸發更新）
subscribe(() => { if (view()) return; const a = document.activeElement; if (a && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) return; render(); });
if (me) afterLogin();
render();
// 連資料庫：登入狀態改變時重新整理畫面
if (!DEMO) onUser(u => {
  const was = me; authReady = u.ready; me = u.email || '';
  if (me && me !== was) {
    // 正在填報名表時登入：保留填好的內容
    if (wiz) wiz.contact.email = me; else { focus = ''; wiz = null; edit = null; tab = ''; }
  }
  render();
  if (me && pendingSubmit && view() === 'wiz') { pendingSubmit = false; wizSubmit(); }
});
