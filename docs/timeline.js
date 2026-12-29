// 文件時間軸：籌備期 → 賽前一週 → 至少賽前一天。每份文件列出印刷規格、份數、影印方式、負責人；印前檢查並和往年比較，檢查完、印好分別打勾。
// 份數與影印方式的預設值照第十三屆的影印清單；改過的存在 {第 N 屆}/desk/prt/{id}。
import { esc, icon } from '../live/js/ui.js';
import { md } from './plan.js';
import { BLANK } from './word.js';

// [id, 名稱, 印刷, 大小（多個可選）, 紙色, 份數, 影印方式]
const I = (id, name, color, size, paper, q, w) => ({ id, name, color, sizes: size ? size.split('/') : [], paper, q, w });
export const WEEK = [I('book', '秩序冊', '彩色', 'A4', '白', 5, '影印店'), I('park', '臨時停車證')];
export const PREP = [I('plan', '企劃書'), I('rule', '競賽規程')];
export const DAY = [
  ['簽到處', [I('rcpt', '繳費證明', '黑白', 'A4', '白', 1, '教練'), I('sign', '簽到單', '黑白', 'A4', '白', 1, '教練'), I('stu', '臨時學生證', '黑白', 'A4', '白', 4, '教練'), I('lu', '點單說明', '黑白', 'A4', '白', 1, '影印店')]],
  ['場控廣播', [I('rare', '生僻字表', '黑白', 'A4', '白', 1, '教練'), I('blank', '空白球桌圖', '黑白', 'A4', '白', 1, '教練'), I('split', '拆桌小紙條', '黑白', 'A4', '白', 4, '影印店'), I('slips', '場次小紙條', '黑白', 'A4', '白', 1, '影印店')]],
  ['抽籤', [I('lots', '決賽籤', '彩色', 'A3', '白', 1, '教練')]],
  ['領獎', [I('award', '領獎簽收表', '黑白', 'A4', '白', 1, '教練')]],
  ['公告', [I('qr', '即時賽程 QR code', '黑白', 'A4', '白', 20, '影印店'), I('chart', '籤表', '黑白', 'A3', '白', 1, '影印店'), I('time', '賽程時間表', '彩色', 'A3', '白', 1, '教練'), I('num', '桌號', '黑白', 'A4', '白', 2, '教練'), { ...I('signw', '場地標示', '黑白', 'A4', '白', 1, '教練'), note: '廁所、飲水、用餐區' }, { ...I('signy', '場地標示', '黑白', 'A4', '黃', 1, '影印店'), note: '簽到處、大會台、醫護站' }]],
  ['裁判', [I('ref', '裁判簽到表', '黑白', 'A4', '白', 1, '教練')]],
];
export const WAYS = ['影印店', '教練', '自己印'];
const COLORS = ['黑白', '彩色'], SIZES = ['A4', 'A3', 'B4', 'B5'], PAPERS = ['白', '黃', '藍', '綠', '粉紅'];
/** 全部文件，依時間軸順序 */
export const ALL = [...PREP, ...WEEK, ...DAY.flatMap(g => g[1])];
/** 一份文件目前的設定：這一屆改過的 → 上一屆的份數與影印方式 → 預設 */
export const setting = (it, prt, prev) => { const a = prt[it.id] || {}, b = prev[it.id] || {}; return { q: a.q ?? b.q ?? it.q ?? '', w: a.w ?? b.w ?? it.w ?? '', size: a.size ?? b.size ?? it.sizes[0] ?? '', color: a.color ?? b.color ?? it.color, paper: a.paper ?? b.paper ?? it.paper, by: a.by || '', chk: !!a.chk, ok: !!a.ok }; };
/** 篩選：影印方式、負責人、還沒完成 */
export const match = (it, prt, prev, f = {}) => { const v = setting(it, prt, prev); return (!f.w || (it.sizes.length > 0 && v.w === f.w)) && (!f.by || (f.is ? f.is(v.by, f.by) : v.by === f.by)) && !(f.todo && v.ok); };
/** 影印清單的列 */
export const listRows = x => [['秩序冊', [WEEK[0]]], ...DAY].flatMap(([g, l]) => l.filter(it => match(it, x.prt, x.prevPrt, x.flt)).map(it => ({ ...it, grp: g, ...setting(it, x.prt, x.prevPrt), pages: x.pages[it.id] })));

const opt = (l, v) => l.map(z => `<option ${z === v ? 'selected' : ''}>${z}</option>`).join('');
const btn = (d, ic, label, o = '') => `<button class="btn sm" ${d} ${o}>${icon(ic)}${label}</button>`;
/** x：{ c 文件資料, prt, prevPrt, pages, has 有沒有資料可印, miss(k), busy, evs, parks, parkOpen, other 大會台是別屆 } */
export function timelineView(x) {
  const today = new Date().toLocaleDateString('sv-SE'), days = x.c.days, d0 = days[0] ? new Date(`${days[0]}T12:00`) : null;
  const before = n => { if (!d0) return ''; const d = new Date(d0); d.setDate(d.getDate() - n); return d.toISOString().slice(0, 10); };
  const act = it => {
    const k = { plan: 'p', rule: 'r', book: 'b' }[it.id];
    if (k) return k === 'b' && !x.has.book ? '<span class="tw">匯入籤表後產生</span>' : `${x.miss(k) ? `<button class="needn" data-pneed="${k}">尚缺 ${x.miss(k)} 項</button>` : ''}${btn(`data-paper="${k}"`, 'download', x.busy === k ? '產生中' : 'Word', x.busy ? 'disabled' : '')}`;
    if (it.id === 'park') return `<button class="btn ghost sm" data-parkopen aria-expanded="${x.parkOpen}">${icon(x.parkOpen ? 'chevup' : 'chevdown')}申請方式</button>`;
    const h = x.has[it.id];
    if (typeof h === 'string') return `<span class="tw">${h}</span>`;
    if (h && h.go) return `<button class="needn" data-go="${h.go}">填資料</button>`;
    return it.id === 'sign' ? btn('data-prt="sign"', 'download', 'Word') : btn(`data-prt="${it.id}"`, 'print', '列印');
  };
  const hit = it => match(it, x.prt, x.prevPrt, x.flt);
  const row = it => {
    const v = setting(it, x.prt, x.prevPrt), f = (k, h) => `data-pk="${it.id}|${k}" aria-label="${esc(it.name)}${h}"`, p = !!it.sizes.length, pg = x.pages[it.id];
    return `<div class="tr ${v.ok ? 'ok' : ''} ${p ? '' : 'np'}"><div class="tks">${it.id === 'park' ? '<span></span>' : `<label><input type="checkbox" class="tk" ${f('chk', '檢查')} ${v.chk ? 'checked' : ''}><span>檢查</span></label>`}<label><input type="checkbox" class="tk" ${f('ok', '完成')} ${v.ok ? 'checked' : ''}><span>完成</span></label></div>
      <div class="tn"><b>${esc(it.name)}</b>${it.note ? `<span class="muted small">${it.note}</span>` : ''}${it.id === 'slips' && x.evs.length ? `<select id="docev" aria-label="項目"><option value="">全部</option>${x.evs.map(e => `<option>${e}</option>`).join('')}</select>` : ''}${it.id === 'park' && x.parks ? `<span class="muted small">報名登記 ${x.parks} 張</span>` : ''}</div>
      <div class="ts">${p ? `<select ${f('color', '印刷')}>${opt(COLORS, v.color)}</select><select ${f('size', '紙張大小')}>${opt(SIZES, v.size)}</select><select class="pp c${PAPERS.indexOf(v.paper)}" ${f('paper', '紙色')}>${PAPERS.map(z => `<option value="${z}" ${z === v.paper ? 'selected' : ''}>${z}紙</option>`).join('')}</select>` : ''}</div>
      <div class="tp">${p && pg ? `${pg} 張` : ''}</div>
      <div class="tq">${p ? `<input ${f('q', '份數')} inputmode="numeric" value="${esc(v.q)}"><i>份</i>` : ''}</div>
      <div class="tm">${p ? `<select ${f('w', '影印方式')}>${WAYS.map(w => `<option ${w === v.w ? 'selected' : ''}>${w}</option>`).join('')}</select>` : ''}</div>
      <div class="tb">${x.who(v.by, f('by', '負責人'))}</div>
      <div class="ta">${act(it)}</div></div>`;
  };
  const headr = '<div class="tr th" aria-hidden="true"><div class="tks"><span>檢查</span><span>完成</span></div><span>文件</span><span>規格</span><span>每份</span><span>份數</span><span>影印</span><span>負責人</span><span></span></div>';
  const headp = headr.replace(/<span>(規格|每份|份數|影印)<\/span>/g, '<span></span>');
  const park = x.parkOpen ? `<ol class="tpark"><li>至少 3 個工作天前，以社團名義向駐警隊申請，表格在駐警隊網站下載。</li><li>附上核簽過的活動申請單，單位主管簽章找課外組。</li><li>使用日期填兩天，張數多估一些。</li><li>選「逕付帳款」，申請當天不用繳費。</li><li>先問清楚未使用的車證何時之前可以退。賽後帶剩下的車證去退還並繳費。</li></ol>` : '';
  const st = [
    { t: '籌備期', due: x.ruleDay || '', items: PREP, html: headp + PREP.filter(hit).map(row).join('') },
    { t: '賽前一週', due: before(7), items: WEEK, html: headr + WEEK.filter(hit).map(row).join('') + (hit(WEEK[1]) ? park : '') },
    { t: '至少賽前一天', due: before(1), items: DAY.flatMap(g => g[1]), tool: `<button class="btn ghost sm" data-prt="list">${icon('print')}影印清單</button>`,
      html: `${x.other ? `<div class="alertbox">大會台目前是${esc(x.other)}，印出來會是${esc(x.other)}的資料</div>` : ''}${headr}${DAY.filter(([, l]) => l.some(hit)).map(([g, l]) => `<h3>${g}</h3>${l.filter(hit).map(row).join('')}`).join('')}` },
  ];
  const vis = st.map(s => s.items.some(hit));
  const cnt = s => s.items.filter(i => setting(i, x.prt, x.prevPrt).ok).length;
  const now = st.findIndex(s => cnt(s) < s.items.length);
  return `<div class="tline">${st.map((s, i) => { const n = cnt(s), all = n === s.items.length, late = !all && s.due && s.due < today, due = md(s.due); return !vis[i] ? '' : `<section class="tst ${all ? 'done' : i === now ? 'now' : ''}"><span class="dot">${all ? icon('check') : i + 1}</span>
    <header><h2>${s.t}</h2>${due !== BLANK ? `<span class="due ${late ? 'late' : ''}">${due}前${late ? '　已超過預定時程' : ''}</span>` : ''}<span class="spacer"></span>${s.tool || ''}<span class="cnt">${n} / ${s.items.length}</span></header>${s.html}</section>`; }).join('') || '<p class="muted">沒有符合的文件。</p>'}</div>`;
}
