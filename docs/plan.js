// 文件資料：企劃書、競賽規程、秩序冊共用的一份資料。
// 屆數、冠名、比賽日期、報名時程、名額、費用、匯款帳號直接取自報名設定；其他的在文件頁填一次，三份文件一起用。
// 存在只有管理員讀得到的 {第 N 屆}/desk/plan，姓名、電話、經費都不寫在程式裡。
import { esc, icon } from '../live/js/ui.js';
import { defaultSettings } from '../reg/js/model.js';
import { toCn } from '../js/util.js';
import { BLANK } from './word.js';

export const SITE = 'https://nctu-ttc.tw';
const WD = '日一二三四五六';
const D = v => { const d = new Date(String(v || '').length > 10 ? v : `${v}T00:00`); return Number.isNaN(+d) ? null : d; };
const p2 = n => String(n).padStart(2, '0');
/** 10/9（六） */
export const md = v => { const d = D(v); return d ? `${d.getMonth() + 1}/${d.getDate()}（${WD[d.getDay()]}）` : BLANK; };
const mdOnly = v => { const d = D(v); return d ? `${d.getMonth() + 1}/${d.getDate()}` : BLANK; };
/** 116 年 10 月 9 日（六）12:00；沒有時間就只寫日期 */
export function roc(v, year = true) {
  const d = D(v); if (!d) return BLANK;
  return `${year ? `${d.getFullYear() - 1911} 年 ` : ''}${d.getMonth() + 1} 月 ${d.getDate()} 日（${WD[d.getDay()]}）${String(v).length > 10 ? `${p2(d.getHours())}:${p2(d.getMinutes())}` : ''}`;
}
const plus = (v, n) => { const d = D(v); if (!d) return ''; d.setDate(d.getDate() + n); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };
export const money = n => Number(n || 0).toLocaleString('en-US');

/** 籌備委員（企劃書與秩序冊）與秩序冊另外要列的人；存檔時只存姓名 */
export const STAFF = [
  ['guide', '指導老師', '指導一切盃賽事務'], ['chief', '總召', '辦理一切盃賽事務'], ['sec', '執行秘書', '協助總召辦理盃賽事務'],
  ['comp', '競賽組組長', '現場掌控賽程及比賽相關事務'], ['pr', '文宣組組長', '公關函及秩序冊相關製作事務'], ['fin', '總務組組長', '掌管經費收支及匯款相關事務'], ['site', '場務組組長', '記錄、檢錄及場地整理'],
];
export const JURY = [['juryc', '技術審判召集人'], ['jury', '技術審判委員'], ['ref', '裁判長'], ['ref2', '副裁判長'], ['refs', '裁判']];
const AUTO = {
  refs: '國立陽明交通大學桌球隊、國立陽明交通大學女桌社、新竹市立香山高級中學桌球隊',
  host: '國立陽明交通大學女桌社', org: '國立陽明交通大學桌球隊',
  adv: '中華民國大專校院體育總會、國立陽明交通大學學務處課外活動輔導二組、國立陽明交通大學體育室、國立陽明交通大學校友會',
  venue: '國立陽明交通大學光復校區體育館（新竹市東區大學路 1001 號）', drawAt: '國立陽明交通大學綜合球館一樓桌球室',
  day1: '大專組', day2: '大專組、社會組', ball: '三星比賽用球', month: '9',
};
/** 支出的品項；數量＝次數 × 天數（或時數）。單價與數量各屆自己填，或帶入上屆 */
const EXP = [['球桌', '張'], ['裁判費用', '人*天'], ['獎盃費用', '組'], ['獎金', ''], ['清潔費', '天'], ['工作人員午餐', '人*天'], ['礦泉水', '箱'], ['海報用具', ''], ['雜支', '天'], ['燈光費用', '小時*天'], ['紅布條', ''], ['音響設備', '天']];
export const emptyPlan = () => ({ v: {}, exp: EXP.map(([n, u]) => ({ n, u, p: '', q: '', d: '' })), inc: [{ n: '團體報名費', k: 'team', q: '' }, { n: '個人單打報名費', k: 'single', q: '' }, { n: '個人雙打報名費', k: 'double', q: '' }], prize: { team: [3000, 2000, 1000], ind: [1000, 800, 300] } });

/** 把報名設定與填好的資料合成一份，沒填的用自動值，都沒有就標成空白 */
export function resolve(plan, settings) {
  const s = { ...defaultSettings(), ...(settings || {}) }, t = s.timeline || {}, days = s.dates || [];
  const y = (D(days[0]) || new Date()).getFullYear() - 1911;
  const demoBank = !s.bank || /示範/.test(s.bank.name || '') || !s.bank.account;
  const auto = {
    ...AUTO, mail: s.contactMail || '',
    s_book: '9 月初', s_ann: '9 月初', s_apply: '9 月中', s_rule: '9 月底', s_reg: t.open ? `${mdOnly(t.open)} 至 ${mdOnly(t.close)}` : '',
    s_draw: md(t.drawAt), s_pub: md(t.publish), s_play: days.filter(Boolean).map(mdOnly).join('、'), s_result: md(plus(days[days.length - 1], 1)), s_report: md(plus(days[days.length - 1], 5)),
  };
  const raw = k => String(plan.v[k] ?? '').trim() || auto[k] || '';
  const ev = s.events || {}, fee = k => Number((ev[k] || {}).fee) || 0;
  const prize = plan.prize || emptyPlan().prize;
  const prizeSum = 3 * (prize.team[0] + prize.team[1] + prize.team[2] * 2) + 4 * (prize.ind[0] + prize.ind[1] + prize.ind[2] * 2);
  const exp = plan.exp.map(x => { const auto1 = x.n === '獎金'; const sum = auto1 ? prizeSum : (Number(x.p) || 0) * (Number(x.q) || 0) * (Number(x.d) || 1); return { ...x, auto: auto1, sum }; });
  const inc = plan.inc.map(x => { const f = x.k === 'team' ? fee('男團') : x.k === 'single' ? fee('男單') : x.k === 'double' ? fee('男雙') : 0; const p = x.p != null && x.p !== '' ? Number(x.p) : f; return { ...x, p, sum: p * (Number(x.q) || 0) }; });
  const tot = l => l.reduce((a, x) => a + x.sum, 0);
  return {
    plan, auto, raw, get: k => raw(k) || BLANK, s, t, ev, fee, days, y, prize, prizeSum, exp, inc, expSum: tot(exp), incSum: tot(inc), demoBank,
    ed: s.edition || '', sp: String(s.sponsor || '').trim(), title: `${s.edition || ''}${s.sponsor ? ` ${String(s.sponsor).trim()} ` : ''}交大盃`, bank: demoBank ? { name: BLANK, code: BLANK, account: BLANK } : s.bank,
    made: `中華民國${cnYear(y)}年${toCn(Number(raw('month')) || 9)}月`,
  };
}
/** 116 → 一百一十六 */
const cnYear = n => { const h = Math.floor(n / 100), r = n % 100; return `${toCn(h)}百${r ? (r < 10 ? `零${toCn(r)}` : r < 20 ? `一${toCn(r)}` : toCn(r)) : ''}`; };

/** 還沒填的必填欄位與日期前後不合的地方；doc：plan 企劃書、rule 規程、book 秩序冊 */
export function missing(c) {
  const out = [], need = (k, label, tab, docs) => { if (!c.raw(k)) out.push({ k, label, tab, docs }); };
  need('cname', '聯絡人', 'base', 'p'); need('cphone', '聯絡電話', 'base', 'p'); need('holder', '匯款戶名', 'base', 'prb');
  need('schools', '參賽學校名單', 'base', 'p'); [['eU', '預估校數'], ['eT', '預估隊數'], ['eM', '團體男生人次'], ['eW', '團體女生人次'], ['eI', '個人賽人次']].forEach(([k, l]) => need(k, l, 'base', 'p'));
  STAFF.forEach(([k, l]) => need(k, l, 'staff', 'pb')); JURY.forEach(([k, l]) => need(k, l, 'staff', 'b'));
  c.exp.forEach((x, i) => { if (!x.auto && !x.sum) out.push({ k: `exp${i}`, label: `${x.n}金額`, tab: 'money', docs: 'p' }); });
  c.inc.forEach((x, i) => { if (!x.sum) out.push({ k: `inc${i}`, label: `${x.n}數量`, tab: 'money', docs: 'p' }); });
  return out;
}
export function dateIssues(c) {
  const t = c.t, out = [], v = k => +(D(t[k]) || NaN), end = c.days.length ? +D(c.days[0]) : NaN;
  if (c.demoBank) out.push('報名設定還沒填匯款帳號');
  const seq = [['open', '開始報名'], ['close', '報名截止'], ['waitMailStart', '開始寄候補信'], ['waitMailEnd', '候補信寄完'], ['waitPayEnd', '候補匯款截止'], ['editClose', '名單修改截止'], ['drawAt', '抽籤'], ['publish', '公布籤表']];
  for (let i = 1; i < seq.length; i++) if (v(seq[i][0]) < v(seq[i - 1][0])) out.push(`${seq[i][1]}早於${seq[i - 1][1]}`);
  if (v('publish') > end) out.push('公布籤表晚於比賽日期');
  return out;
}
/** 帶入上屆：單位、地點、審判委員、經費與獎金沿用；聯絡人、戶名、各組負責人每屆換人，要重新填 */
export function carry(prev) {
  const n = emptyPlan(), v = { ...(prev.v || {}) };
  ['cname', 'cphone', 'mail', 'holder', 'chief', 'sec', 'comp', 'pr', 'fin', 'site', 'month', ...Object.keys(v).filter(k => /^s_/.test(k))].forEach(k => delete v[k]);
  return { ...n, v, exp: Array.isArray(prev.exp) && prev.exp.length ? prev.exp : n.exp, inc: Array.isArray(prev.inc) && prev.inc.length ? prev.inc : n.inc, prize: prev.prize || n.prize };
}

// ---------------- 填寫畫面 ----------------
export const TABS = [['base', '基本'], ['staff', '人員'], ['time', '時程'], ['money', '經費']];
export function planView(c, tab) {
  const f = (k, label, o = {}) => { const own = String(c.plan.v[k] ?? '').trim(), val = own || c.auto[k] || ''; const cls = own && c.auto[k] ? 'chg' : !val ? 'need' : '';
    return `<label class="pf ${o.wide ? 'w' : ''}"><span>${label}</span>${o.area ? `<textarea rows="${o.area}" data-pv="${k}" class="${cls}">${esc(val)}</textarea>` : `<input data-pv="${k}" class="${cls}" value="${esc(val)}" ${o.num ? 'inputmode="numeric"' : ''}>`}</label>`; };
  const pills = `<div class="pills pftabs">${TABS.map(([k, l]) => `<button class="${k === tab ? 'on' : ''}" data-ptab="${k}">${l}</button>`).join('')}</div>`;
  if (tab === 'staff') return `${pills}<h3>籌備委員</h3><div class="pfg">${STAFF.map(([k, l]) => f(k, l)).join('')}</div><h3>審判與裁判</h3><div class="pfg">${JURY.map(([k, l]) => f(k, l, { wide: k === 'jury' || k === 'refs' })).join('')}</div>`;
  if (tab === 'time') return `${pills}<div class="pfg">${SCHED.map(([k, l]) => f(k, l)).join('')}</div>`;
  if (tab === 'money') {
    const inp = (a, i, k, v, ph = '') => `<input data-p${a}="${i}|${k}" value="${esc(v ?? '')}" placeholder="${esc(ph)}" ${k === 'n' || k === 'u' ? '' : 'inputmode="numeric"'} class="${k === 'n' ? 'nm' : k === 'u' ? 'un' : 'nu'}">`;
    const pr = (g, i, l) => `<label class="pf"><span>${l}</span><input data-pprize="${g}|${i}" inputmode="numeric" value="${c.prize[g][i]}"></label>`;
    return `${pills}<h3>支出</h3><div class="tscroll"><table class="list small pfm"><thead><tr><th>項目</th><th>單價</th><th>數量</th><th>天數</th><th>單位</th><th>小計</th><th></th></tr></thead><tbody>
      ${c.exp.map((x, i) => (x.auto ? `<tr><td>${esc(x.n)}</td><td colspan="4"></td><td class="r">${money(x.sum)}</td><td></td></tr>` : `<tr><td>${inp('exp', i, 'n', x.n)}</td><td>${inp('exp', i, 'p', x.p)}</td><td>${inp('exp', i, 'q', x.q)}</td><td>${inp('exp', i, 'd', x.d)}</td><td>${inp('exp', i, 'u', x.u)}</td><td class="r">${money(x.sum)}</td><td><button class="btn ghost sm px" data-pexpdel="${i}" aria-label="刪除" title="刪除">${icon('close')}</button></td></tr>`)).join('')}
      <tr><td><button class="btn ghost sm" data-pexpadd>${icon('plus')}項目</button></td><td colspan="4" class="r"><b>總和</b></td><td class="r"><b>${money(c.expSum)}</b></td><td></td></tr></tbody></table></div>
      <h3>收入</h3><div class="tscroll"><table class="list small pfm"><thead><tr><th>項目</th><th>單價</th><th>數量</th><th>小計</th></tr></thead><tbody>${c.inc.map((x, i) => `<tr><td>${esc(x.n)}</td><td class="r">${money(x.p)}</td><td>${inp('inc', i, 'q', x.q)}</td><td class="r">${money(x.sum)}</td></tr>`).join('')}
      <tr><td colspan="3" class="r"><b>申請補助</b></td><td class="r"><b>${money(c.expSum - c.incSum)}</b></td></tr></tbody></table></div>
      <h3>獎金</h3><div class="pfg p3">${pr('team', 0, '團體冠軍')}${pr('team', 1, '團體亞軍')}${pr('team', 2, '團體季軍')}${pr('ind', 0, '個人冠軍')}${pr('ind', 1, '個人亞軍')}${pr('ind', 2, '個人季軍')}</div>`;
  }
  const line = (k, v) => `<div><dt>${k}</dt><dd>${v}</dd></div>`, dt = v => esc(roc(v, false)).split(BLANK).join('未填');
  return `${pills}<div class="row"><h3>報名設定</h3><span class="spacer"></span><a class="btn ghost sm" href="../reg/admin.html">${icon('edit')}修改</a></div>
    <dl class="pfs">${line('名稱', esc(c.title))}${line('比賽', c.days.filter(Boolean).map(dt).join('、') || '未填')}${line('報名', `${dt(c.t.open)} 至 ${dt(c.t.close)}`)}${line('抽籤', dt(c.t.drawAt))}${line('帳號', c.demoBank ? '<b class="bad">未填</b>' : `${esc(c.bank.name)}（${esc(c.bank.code)}）${esc(c.bank.account)}`)}</dl>
    <h3>聯絡與匯款</h3><div class="pfg">${f('cname', '聯絡人')}${f('cphone', '聯絡電話')}${f('mail', '聯絡信箱')}${f('holder', '匯款戶名')}</div>
    <h3>單位與場地</h3><div class="pfg">${f('host', '主辦單位')}${f('org', '承辦單位')}${f('adv', '指導單位', { wide: true })}${f('venue', '比賽地點', { wide: true })}${f('drawAt', '抽籤地點', { wide: true })}${f('day1', '第一天組別')}${f('day2', '第二天組別')}${f('ball', '比賽用球')}${f('month', '企劃書月份', { num: true })}</div>
    <div class="row"><h3>預期效益</h3><span class="spacer"></span><button class="btn ghost sm" data-pschools>${icon('download')}帶入上屆學校</button></div>
    <div class="pfg">${f('eU', '團體校數', { num: true })}${f('eT', '團體隊數', { num: true })}${f('eM', '團體男生人次', { num: true })}${f('eW', '團體女生人次', { num: true })}${f('eI', '個人賽人次', { num: true })}${f('schools', '參賽學校名單', { wide: true, area: 4 })}</div>`;
}
/** 籌備時程 */
export const SCHED = [['s_book', '場地申請'], ['s_ann', '公告比賽日期及項目'], ['s_apply', '提出活動申請'], ['s_rule', '公告競賽規程'], ['s_reg', '報名期間'], ['s_draw', '抽籤'], ['s_pub', '公布賽程及時間表、開始製作秩序冊'], ['s_play', '比賽當天'], ['s_result', '公布成績報告'], ['s_report', '繳交活動成果報告書']];
