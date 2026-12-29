// 三份正式文件：企劃書、競賽規程、秩序冊（Word）。條文寫在這裡，日期、金額、名額都從 resolve() 的資料帶入。
import { book, run, para, table, clauses, tocLine, BLANK } from './word.js';
import { STAFF, JURY, SCHED, SITE, roc, money } from './plan.js';
import { toCn } from '../js/util.js';
import { looseKey, unitFromTeam } from '../js/schools.js';

const HEAD = '陽明交通大學女桌社';
const CONTEST = '全國大專校院桌球錦標賽';
const list = s => String(s || '').split(/[、,，;；\n]+/).map(x => x.trim()).filter(Boolean);
const h1 = (t, o = {}) => para(run(t, { sz: 36, b: true }), { jc: 'center', after: 200, style: 'Heading1', ...o });
const KNAME = { 男團: '大專男子組團體賽', 女團: '大專女子組團體賽', 社團: '社會組團體賽', 男單: '大專男子組個人單打賽', 女單: '大專女子組個人單打賽', 男雙: '大專男子組個人雙打賽', 女雙: '大專女子組個人雙打賽' };
const ORDER = ['男團', '女團', '男單', '女單', '男雙', '女雙', '社團'];
const UNIT = ev => (/團$/.test(ev) ? '隊' : /雙$/.test(ev) ? '組' : '名');

/** 競賽規程的條文；full：企劃書版，多參賽學校名單與預期效益 */
export function ruleList(c, full) {
  const g = c.get, t = c.t, L = [], a = (lv, x) => L.push([lv, x.replace(/）\s+/g, '）')]);
  const nt = n => `新台幣 ${money(n)} 元整`, quota = ev => Number((c.ev[ev] || {}).quota) || 0;
  const max = Number((c.ev.男團 || {}).max) || 9, per = Number((c.ev.男單 || {}).perUnitOk) || 0, five = '六人五點制（單、單、雙、單、單），不得兼點';
  a(1, '主旨：為提倡大專校院桌球運動風氣，促進大學生積極進取的精神及身心的健全發展，也藉此提供適當校際聯誼活動，達到各校同學感情交流、球技切磋、以球會友目的，特舉辦本比賽。');
  a(1, `指導單位：${g('adv')}。`); a(1, `主辦單位：${g('host')}。`); a(1, `承辦單位：${g('org')}。`);
  a(1, '比賽日期：'); c.days.filter(Boolean).forEach((d, i) => a(0, `${roc(d)}${g(`day${i + 1}`)}。`));
  a(1, '比賽地點：'); a(0, `${g('venue')}。`);
  if (full) { a(1, '參賽學校名單：'); L.push(['S', list(c.raw('schools'))]); }
  a(1, '參加資格：');
  a(2, `大專組以全國大專校院運動會桌球項目最新規定之一般組參賽資格者為限，體保、體資生不得報名參賽。團體賽每隊報名人數以 ${max} 人為上限，且不得跨生理性別報名，參賽選手請務必攜帶學生證。`);
  a(2, '個人賽項目，單、雙打每人限報一項，不可重複報名。'); a(2, '社會組資格不限。');
  if (full) a(1, `預期效益：預估團體賽 ${g('eU')} 校 ${g('eT')} 隊（男生 ${g('eM')} 人次、女生 ${g('eW')} 人次，共 ${c.raw('eM') && c.raw('eW') ? Number(c.raw('eM')) + Number(c.raw('eW')) : BLANK} 人次），個人賽單、雙打約 ${g('eI')} 人次，總計 ${c.raw('eM') && c.raw('eW') && c.raw('eI') ? Number(c.raw('eM')) + Number(c.raw('eW')) + Number(c.raw('eI')) : BLANK} 人次參賽。`);
  a(1, '比賽項目：');
  ORDER.forEach(ev => a(2, `${KNAME[ev]}${/團$/.test(ev) ? `：${five}` : ''}${quota(ev) ? `，限總數 ${quota(ev)} ${UNIT(ev)}` : ''}。`));
  a(1, '競賽辦法：');
  a(2, '比賽制度：');
  a(3, '團體賽預賽採分組循環，各組取前二名晉級決賽；決賽經抽籤後採單淘汰制。');
  a(3, '團體賽每場比賽採六人五點制（單、單、雙、單、單），不可兼點，每點採五局三勝制，每局 11 分。');
  a(3, '個人賽採單淘汰制，每場採五局三勝制，每局 11 分。');
  a(3, '空點之後各點以負論。');
  a(3, '循環賽成績計算方式：');
  a(4, '勝一場得二分，敗一場得一分，積分多者名次在前。');
  a(4, '凡中途棄權退出比賽或經大會判定失格之球隊，其已賽成績不予計算，往後之出賽權亦予取消。');
  a(4, '如遇二隊積分相同時，以該二隊比賽之勝隊名次在前。');
  a(4, '如遇三隊或三隊以上積分相同時，以該相關隊之比賽結果依下列順序判定：（勝點和）÷（負點和）之商大者、（總勝局數）÷（總負局數）之商大者、（總勝分）÷（總負分）之商大者名次在前；若勝點、局、分皆相同，由裁判長抽籤決定名次。');
  a(2, '比賽規則：採用中華民國桌球協會審定發行之最新桌球規則。');
  a(2, `比賽用球：${g('ball')}。`);
  a(2, '為了賽程順利進行，場地安排得由大會隨時視情況調度及分場同時舉行，各隊不得異議。');
  a(1, '報名辦法：');
  a(2, '報名時程：');
  a(3, `報名及匯款回報：${roc(t.open)} 至 ${roc(t.close, false)}。`);
  a(3, '送出報名表並完成匯款回報，兩者皆完成才算完成報名；未繳報名費或逾期恕不受理。');
  a(3, `候補遞補結果：${roc(t.waitMailStart, false)} 至 ${roc(t.waitMailEnd, false)} 陸續以電子郵件通知。`);
  a(3, `參賽名單如需更改，請於 ${roc(t.editClose, false)} 前登入報名網站修改，逾期不受理。`);
  a(2, `報名方式：各組一律於賽事網站報名（${SITE}）。`);
  a(2, '報名費及注意事項：');
  a(3, '報名費：');
  [['男團', '每隊'], ['女團', '每隊'], ['男單', '每人'], ['女單', '每人'], ['男雙', '每組'], ['女雙', '每組'], ['社團', '每隊']].forEach(([ev, w]) => a(4, `${KNAME[ev]}${w}${nt(c.fee(ev))}。${ev === '男單' && per ? `報名時只需支付正取費用（每校最多 ${per} 人），備取費用於遞補成功的通知信中說明。` : ''}`));
  a(3, '注意事項：');
  const basis = { submit: '送出報名表', received: '主辦單位確認收到款項' }[c.s.basis] || '完成匯款回報';
  ORDER.filter(quota).forEach(ev => a(4, ev === '男單' && per
    ? `${KNAME[ev]}限總數 ${quota(ev)} 名，以${basis}的時間先後為依據。每校限正取 ${per} 名，其餘列為備取；報名截止時未達上限，將依序遞補各校備取（每輪每校一位）。遞補成功者請於通知信所列期限內繳交費用。${c.s.hostUnit ? `${c.s.hostUnit}不適用每校正取上限之規定。` : ''}`
    : `${KNAME[ev]}限總數 ${quota(ev)} ${UNIT(ev)}，以${basis}的時間先後為依據。`));
  const free = ORDER.filter(ev => !quota(ev)); if (free.length) a(4, `${free.map(ev => KNAME[ev]).join('、')}無名額限制。`);
  a(4, '個人賽若報名未滿 8 名（組）則取消比賽並全額退費。');
  a(4, '大專團體組之隊名限使用學校名稱加上一個可以編號的字元，例如：陽明交大A、陽明交大紅。');
  a(4, `社會團體組隊名限 ${Number((c.ev.社團 || {}).nameMax) || 6} 個中文字以內（英文字母、數字兩個算一個字），若超過由主辦單位斟酌改名。`);
  a(4, '各項目額滿時於賽事網站公告；未報名成功者全額退費。');
  a(4, `開車進入陽明交通大學校園需申請停車證（一車一張，可停放一日，每張 ${c.s.parkingPrice} 元），請於報名時填寫所需張數，並連同報名費一同匯款（例：4 張停車證共 ${4 * c.s.parkingPrice} 元）。`);
  a(2, '報名費繳交方式：');
  a(3, `匯款銀行：${c.bank.name}（代碼 ${c.bank.code}）`); a(3, `戶名：${g('holder')}`); a(3, `帳號：${c.bank.account}`);
  a(3, `正取匯款期限為 ${roc(t.close)}；候補匯款時間為 ${roc(t.waitPayStart)} 至 ${roc(t.waitPayEnd, false)}，並以遞補通知信所列期限為準。逾期恕不受理。`);
  a(3, '匯款後請登入報名網站回報匯款金額、時間與帳號末五碼；對帳結果可於報名網站查詢。');
  a(3, '如需繳費證明，請於報名表備註填寫抬頭與統一編號，比賽當天至大會台領取；繳費證明僅蓋主辦單位章。');
  a(3, `若有任何問題，歡迎來信（${g('mail')}）或私訊交大盃${CONTEST}粉絲專頁。`);
  a(1, '比賽抽籤：');
  a(2, `${roc(t.drawAt)} 於${g('drawAt')}進行抽籤，未出席抽籤之單位均由主辦單位代為抽籤，抽籤結果不得異議。`);
  a(2, `抽籤結果將於 ${roc(t.publish, false)} 公布於賽事網站與粉絲專頁。`);
  a(2, '團體賽決賽籤表於預賽結束後當場抽籤，且同組冠、亞軍第一輪分開。團體賽循環及個人賽第一輪若遇到同校，將會進行重抽。');
  a(1, '附則：');
  a(2, '球員出場比賽，大專組必須攜帶學生證，各組均須自備球拍，以備查驗。球員應穿著整齊服裝（以運動服為主），上衣不可為白色。');
  a(2, '運動員應準時出場參加比賽，若逾 10 分鐘未出場者視同棄權。');
  a(2, '運動員均應遵守比賽規則，並服從裁判，否則裁判有權停止該場比賽。');
  a(2, '若有資格不符或代打行為經查證後，即取消該名選手之出賽權；若於團體賽有此情形，則該隊以失格論，其已賽成績不予計算，往後之出賽權亦予取消。');
  a(2, '凡比賽時發生規則或本辦法中無明文規定之問題時，由技術審判委員審議決定，其判決即為終決。');
  a(2, '大會有權將賽程提早進行，請各隊勿隨意離開比賽會場。');
  a(2, '若因疫情或其他不可抗力之因素導致本屆賽事無法舉辦時，報名費將扣除手續費後退還。');
  const aw = (name, p, thing) => { a(2, `${name}取前四名：`); a(3, `冠軍頒發${thing}，獎金${nt(p[0])}。`); a(3, `亞軍頒發${thing}，獎金${nt(p[1])}。`); a(3, `季軍取兩名，分別頒發${thing}，獎金${nt(p[2])}。`); };
  a(1, '獎勵辦法：'); aw('大專團體賽', c.prize.team, '獎盃乙座'); aw('個人賽單、雙打各項目', c.prize.ind, '獎牌乙面'); aw('社會團體賽', c.prize.team, '獎盃乙座');
  a(1, '本規程如有未盡事宜，得由大會隨時修正及公布之。');
  return L;
}
/** 條文轉段落；參賽學校名單用六欄無框表格 */
function ruleBody(c, full, sz) {
  const L = ruleList(c, full), i = L.findIndex(x => x[0] === 'S');
  if (i < 0) return clauses(L, sz);
  const names = L[i][1], rows = []; for (let k = 0; k < Math.max(1, names.length); k += 4) rows.push([0, 1, 2, 3].map(j => names[k + j] || (names.length ? '' : j ? '' : BLANK)));
  const all = clauses(L.filter((_, k) => k !== i), sz), ps = all.split('</w:p>');
  // 表格插在「參賽學校名單：」那一段後面
  return `${ps.slice(0, i).join('</w:p>')}</w:p>${table([2150, 2150, 2150, 2150], rows, { border: false, sz: 22, h: 340, jc: 'left' })}${ps.slice(i).join('</w:p>')}`;
}

/** 企劃書 */
export function proposal(c) {
  const b = book({ header: HEAD, title: `${c.title}企劃書` });
  const cover = para('', { before: 2600 }) + para(run(c.title, { sz: 60, b: true }), { jc: 'center', after: 160 }) + para(run(CONTEST, { sz: 48, b: true }), { jc: 'center', after: 160 }) + para(run('企劃書', { sz: 48, b: true }), { jc: 'center', after: 4600 })
    + [`聯絡人：${c.get('cname')}`, `手機：${c.get('cphone')}`, `Email：${c.get('mail')}`].map(t => para(run(t, { sz: 28 }), { jc: 'right', after: 60 })).join('')
    + para(run(`${c.get('host')}　謹製`, { sz: 32 }), { jc: 'center', before: 700, after: 100 }) + para(run(c.made, { sz: 32 }), { jc: 'center' });
  const toc = h1('目錄', { pb: true, after: 400, style: '' }) + [['籌備委員', 'a1', 3], ['籌備時程', 'a2', 3], ['競賽規程', 'a3', 4], ['經費預算表', 'a4', 8]].map(([t, m, p]) => tocLine(t, m, p, { sz: 28, after: 200 })).join('');
  const staff = h1('籌備委員', { pb: true, bm: 'a1' }) + table([1800, 4300, 2900], [['職稱', '工作內容', '姓名'], ...STAFF.map(([k, r, w]) => [r, w, list(c.raw(k)).join('、') || BLANK])], { h: 520, sz: 24, head: 1 })
    + h1('籌備時程', { before: 600, bm: 'a2' }) + table([3200, 5800], [['時間', '事項'], ...SCHED.map(([k, l]) => [c.get(k), l])], { h: 460, sz: 24, head: 1 });
  const rule = h1('競賽規程', { pb: true, bm: 'a3' }) + ruleBody(c, true, 24);
  const qty = x => { const q = String(x.q || ''), d = String(x.d || ''), u = String(x.u || ''); return x.auto ? '' : `${q || BLANK}${d ? `*${d}` : ''}${u ? `（${u}）` : ''}`; };
  const cols = [2600, 1700, 2700, 2000], sum = (t, v) => [{ t, b: true }, '', '', { t: money(v), b: true }];
  const budget = h1('經費預算表', { pb: true, bm: 'a4' }) + para(run('支出', { sz: 28, b: true }), { after: 80 })
    + table(cols, [['費用名稱', '單價', '數量', '總和'], ...c.exp.map(x => [x.n, x.auto ? '' : x.p === '' || x.p == null ? BLANK : money(x.p), qty(x), money(x.sum)]), sum('總和', c.expSum)], { h: 440, sz: 24, head: 1 })
    + para(run('收入', { sz: 28, b: true }), { before: 360, after: 80 })
    + table(cols, [['名稱', '單價', '數量', '總和'], ...c.inc.map(x => [x.n, money(x.p), `${x.q || BLANK}${x.k === 'team' ? '（隊）' : x.k === 'single' ? '（人）' : '（組）'}`, money(x.sum)]), sum('總和', c.incSum)], { h: 440, sz: 24, head: 1 })
    + para(run(`申請補助費用：支出－收入＝$${money(c.expSum)}－$${money(c.incSum)}＝$${money(c.expSum - c.incSum)}`, { sz: 26, b: true }), { before: 360 });
  return b.save(cover + toc + staff + rule + budget);
}

/** 競賽規程單行本 */
export function rules(c) {
  const b = book({ header: HEAD, title: `${c.title}${CONTEST}競賽規程` });
  return b.save(para(run(`${c.title}${CONTEST}競賽規程`, { sz: 28, b: true }), { jc: 'center', after: 160 }) + ruleBody(c, false, 24));
}

// ---------------- 秩序冊 ----------------
export const LABEL = { 男團: '大專男子團體', 女團: '大專女子團體', 社團: '社會團體組', 男單: '大專男子單打', 男雙: '大專男子雙打', 女單: '大專女子單打', 女雙: '大專女子雙打' };
const KAI = '"標楷體","DFKai-SB","BiauKai","Kaiti TC","Noto Serif TC",serif';

/** 單淘汰籤表圖：從 root 這一場往下畫；stop 裡的場次當成葉子，寫「○○勝」 */
export function drawTree(byNum, root, leafText, stop, S = 2) {
  const leaves = [], pos = new Map(); let depth = 0;
  const W = 720 * S, H = 1000 * S, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  (function count(m, d) { depth = Math.max(depth, d); m.src.forEach((s, i) => { const k = s.ref != null ? byNum.get(s.ref) : null; if (k && !stop.has(k.num)) count(k, d + 1); else leaves.push(k ? { t: [`${k.label}勝`] } : { t: leafText(i ? m.B : m.A, s.pos) }); }); })(root, 1);
  const g = cv.getContext('2d'), n = leaves.length, rh = Math.min((H - 60 * S) / n, 76 * S), fs = Math.min(17 * S, rh * 0.62), top = 20 * S;
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.fillStyle = '#000'; g.strokeStyle = '#000'; g.lineWidth = 1.4 * S; g.textBaseline = 'middle';
  g.font = `${fs}px ${KAI}`;
  const c0 = Math.max(...leaves.map(l => g.measureText(l.t[0] || '').width)), c1 = Math.max(0, ...leaves.map(l => (l.t[1] ? g.measureText(l.t[1]).width : 0))), c2 = leaves.some(l => l.t[2]) ? g.measureText('128').width : 0, gap = fs * 0.7;
  const X0 = c0 + (c1 ? c1 + gap : 0) + (c2 ? c2 + gap : 0) + gap, step = Math.min((W - X0 - 10 * S) / (depth + 1), 105 * S), nf = Math.min(14 * S, rh * 0.55);
  let row = 0;
  const line = (...p) => { g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); };
  const place = m => { // 回傳 { x, y }：這場的橫線起點
    const ks = m.src.map(s => { const k = s.ref != null ? byNum.get(s.ref) : null; if (k && !stop.has(k.num)) return place(k); const y = top + rh * row + rh / 2, l = leaves[row++]; g.textAlign = 'left'; g.fillText(l.t[0] || '', 0, y); if (l.t[1]) g.fillText(l.t[1], c0 + gap, y); if (l.t[2]) { g.textAlign = 'right'; g.fillText(l.t[2], X0 - gap, y); } return { x: X0, y, d: 0 }; });
    const d = Math.max(ks[0].d, ks[1].d) + 1, x = X0 + step * d, y = (ks[0].y + ks[1].y) / 2;
    line(ks[0].x, ks[0].y, x, ks[0].y, x, ks[1].y, ks[1].x, ks[1].y); g.textAlign = 'right';
    const f = g.font; g.font = `${nf}px ${KAI}`; g.fillText(m.label.replace(/^決\((.+)\)$/, '$1'), x - 4 * S, y); g.font = f;
    pos.set(m.num, { x, y }); return { x, y, d };
  };
  const r = place(root); line(r.x, r.y, r.x + Math.min(step, 60 * S), r.y);
  const h = Math.ceil(top + rh * n + 10 * S), out = document.createElement('canvas'); out.width = W; out.height = h; out.getContext('2d').drawImage(cv, 0, 0);
  return { cv: out, w: W, h };
}
const png = cv => new Promise(ok => cv.toBlob(ok, 'image/png'));

/** 一張單淘汰表拆成幾頁：每頁最多 32 籤，超過的分成幾區，最後加一頁後段 */
export function treePages(ms) {
  const byNum = new Map(ms.map(m => [m.num, m])), refd = new Set(ms.flatMap(m => m.src.filter(s => s.ref != null).map(s => s.ref)));
  const root = ms.find(m => !refd.has(m.num)); if (!root) return { byNum, parts: [], top: null, stop: new Set() };
  const size = m => m.src.reduce((a, s) => a + (s.ref != null && byNum.get(s.ref) ? size(byNum.get(s.ref)) : 1), 0);
  if (size(root) <= 34) return { byNum, parts: [], top: root, stop: new Set() };
  // 往下找到每一區都在 32 籤以內的那一層
  let lv = [root]; while (lv.some(m => size(m) > 32)) lv = lv.flatMap(m => m.src.map(s => byNum.get(s.ref)).filter(Boolean));
  return { byNum, parts: lv, top: root, stop: new Set(lv.map(m => m.num)) };
}

/** 報名資料裡的領隊、教練、隊長：{ 團隊: Map(項目|隊名), 單位: Map(男女|單位) } */
export function regPeople(pub, priv) {
  const team = new Map(), unit = new Map();
  Object.entries(pub || {}).forEach(([rid, p]) => {
    const ent = ((priv || {})[rid] || {}).ent || {};
    Object.entries((p && p.e) || {}).forEach(([id, x]) => {
      if (!x || x.out || !/團$/.test(x.ev || '')) return; const e = ent[id] || {};
      const o = { coach: e.coach || '', leader: e.leader || '', captain: e.captain || '', at: x.ts || 0 };
      team.set(`${x.ev}|${looseKey(e.name || '')}`, o);
      const k = `${x.ev[0]}|${looseKey(p.u || '')}`; if (!unit.has(k) || (!unit.get(k).coach && o.coach)) unit.set(k, o);
    });
  });
  return { team, unit };
}

/** 秩序冊；s：大會台資料，D：derive(s)，people：regPeople 的結果 */
export async function programme(c, s, D, people) {
  const b = book({ title: `${c.title}秩序冊` }), E = n => D.events.find(e => e.name === n), raw = n => (s.events || []).find(e => e.name === n) || {};
  if (document.fonts && document.fonts.ready) await document.fonts.ready;
  let page = 0; const toc = [], out = [], bm = () => `b${toc.length + 1}`;
  const chapter = (t, lv = 1) => { const k = bm(); toc.push([lv, t, k, page]); return k; };
  const head = (t, note, o = {}) => para(`${run(t, { sz: 32, b: true })}${note ? run(`　　${note}`, { sz: 20 }) : ''}`, { after: 160, pb: true, ...o });
  const rank4 = () => ['冠軍：', '亞軍：', '季軍：', '季軍：'].map(t => para(run(t, { sz: 24 }), { left: 6600, after: 20 })).join('');
  // 大會組織
  page = 3; let k = chapter('大會組織');
  const nm = x => list(c.raw(x)).join('、') || BLANK;
  const orgRows = [['總指導', nm('guide')], ...JURY.slice(0, 2).map(([x, l]) => [l, nm(x)]), ['總召集人', nm('chief')], ...STAFF.slice(2).map(([x, l]) => [l, nm(x)]), ...JURY.slice(2, 4).map(([x, l]) => [l, nm(x)]), ...(c.sp ? [['贊助單位', c.sp]] : []), ['裁判', nm('refs')]];
  out.push(para(run('大會組織', { sz: 40, b: true }), { jc: 'center', after: 360, pb: true, bm: k, style: 'Heading1' }) + orgRows.map(([l, v]) => para(run(`${l}：${v}`, { sz: 28 }), { left: 280 * (l.length + 1), hang: 280 * (l.length + 1), after: 200 })).join(''));
  page = 4; k = chapter('競賽規程');
  out.push(para(run(`${c.title}${CONTEST}競賽規程`, { sz: 28, b: true }), { jc: 'center', after: 160, pb: true, bm: k, style: 'Heading1' }) + ruleBody(c, false, 24));
  page = 4 + RULE_PAGES;
  // 時間表
  const slots = (s.sched || {}).slots || [];
  if (slots.length) { k = chapter('賽程時間表'); out.push(para(run('賽程時間表', { sz: 40, b: true }), { jc: 'center', after: 200, pb: true, bm: k, style: 'Heading1' }) + timeTables(slots, s.dates || c.days) + ['一、本表為時間預定表，請各隊於預定比賽時間前一小時到場，並留意大會廣播。', '二、因賽程緊湊，必要時大會得採分桌進行比賽，請各隊配合。'].map(t => para(run(t, { sz: 22 }), { before: 60 })).join('')); page++; }
  // 單淘汰
  const trees = async (ms, title, leafText, note, bk) => {
    const T = treePages(ms); if (!T.top) return;
    const put = async (root, stop, t, first, last) => { const r = drawTree(T.byNum, root, leafText, stop); const w = 158, h = Math.min(w * r.h / r.w, last ? 205 : 222); out.push(head(t, note, first ? { bm: bk } : {}) + (last ? rank4() : '') + para(b.img(await png(r.cv), h * r.w / r.h, h, t))); page++; };
    for (let i = 0; i < T.parts.length; i++) { const x = T.parts[i], stop = new Set(); await put(x, stop, `${title}（${toCn(i + 1)}）`, i === 0, false); }
    await put(T.top, T.stop, T.parts.length ? `${title} ${T.parts.length === 2 ? '冠亞賽' : `${toCn(T.parts.length)}強`}` : title, !T.parts.length, true);
  };
  const teams = ['男團', '女團', '社團'].map(E).filter(Boolean), inds = ['男單', '男雙', '女單', '女雙'].map(E).filter(Boolean);
  if (teams.length) {
    chapter('團體賽賽程表'); const first = toc.length - 1;
    for (const e of teams) {
      k = chapter(LABEL[e.name], 2); if (e === teams[0]) toc[first][2] = k;
      // 每頁最多 36 列（一組佔隊數加 3 列）
      const gs = e.groups.slice(); let head1 = true;
      while (gs.length) {
        const pg = []; let h = 0; while (gs.length && h + gs[0].teams.length + 3 <= 36) { h += gs[0].teams.length + 3; pg.push(gs.shift()); } if (!pg.length) pg.push(gs.shift());
        out.push(head(`${LABEL[e.name]}　預賽`, '（各組取前二名晉級）', head1 ? { bm: k } : {}) + pg.map(rrTable).join(para('', { after: 60 }))); head1 = false; page++;
      }
      const fs = e.matches.filter(m => m.stage === 'F'), mark = e.final && e.final.mark;
      if (fs.length) await trees(fs, `${LABEL[e.name]}　決賽`, (x, p) => [`${(mark && mark.get(p)) || ''} ${p}`], '（同組冠、亞軍抽籤時分在籤表上下半區）', '');
    }
  }
  if (inds.length) {
    chapter('個人賽賽程表'); const first = toc.length - 1;
    for (const e of inds) { k = chapter(LABEL[e.name], 2); if (e === inds[0]) toc[first][2] = k; await trees(e.matches, LABEL[e.name], (x, p) => [(x && x.school) || '', (x && x.name) || '', String(p)], '', k); }
  }
  // 名單
  const wrap = t => Math.max(1, Math.ceil([...t].reduce((a, ch) => a + (/[\x20-\x7e]/.test(ch) ? 0.5 : 1), 0) / 33));
  const roster = (title, sub, blocks, bkm, firstOf) => {
    let i = 0, first = true;
    do { let h = 0; const pg = []; while (i < blocks.length && h + blocks[i].h <= 40) { h += blocks[i].h; pg.push(blocks[i++].x); } if (!pg.length && i < blocks.length) pg.push(blocks[i++].x);
      out.push((first ? (firstOf ? para(run(title, { sz: 32, b: true }), { jc: 'center', pb: true, after: 80, style: 'Heading1' }) : '') + para(run(sub, { sz: 28, b: true }), { after: 120, bm: bkm, pb: !firstOf }) : para('', { pb: true })) + pg.join('')); first = false; page++; } while (i < blocks.length);
  };
  const cell = (t, o = {}) => ({ t, jc: 'left', ...o }), gap = para('', { after: 60 });
  const ppl = people || { team: new Map(), unit: new Map() };
  const n2 = i => String(i + 1).padStart(2, '0');
  if (teams.length) {
    chapter('團體賽參賽名單'); const first = toc.length - 1;
    teams.forEach((e, ti) => {
      const ro = raw(e.name).rosters || {}, names = e.groups.flatMap(g => g.teams).filter(Boolean);
      const get = t => ppl.team.get(`${e.name}|${looseKey(t)}`) || {};
      names.sort((x, y) => (get(x).at || 0) - (get(y).at || 0) || unitFromTeam(x).localeCompare(unitFromTeam(y), 'zh-Hant') || x.localeCompare(y, 'zh-Hant'));
      const blocks = names.map((t, i) => { const p = get(t), mem = [...new Set((ro[t] || []).flat().filter(Boolean))].join('、');
        return { h: 3.4 + wrap(mem), x: table([900, 4300, 900, 2900], [[{ ...cell(`${n2(i)}. 隊名：${t}`, { sz: 26 }), span: 2 }, cell('領隊：'), cell(p.leader || '')], [cell('教練：'), cell(p.coach || ''), cell('隊長：'), cell(p.captain || '')], [cell('隊員：'), { ...cell(mem), span: 3 }]], { border: false, sz: 22, h: 360 }) + gap }; });
      k = chapter(LABEL[e.name].replace(/團體$/, '組'), 2); if (!ti) toc[first][2] = k;
      roster('團體賽參賽名單', `（${toCn(ti + 1)}）${LABEL[e.name].replace(/團體$/, '組')}`, blocks, k, !ti);
    });
  }
  if (inds.length) {
    chapter('個人賽參賽名單'); const first = toc.length - 1; let ti = 0;
    [['男', '大專男子組'], ['女', '大專女子組']].forEach(([sx, label]) => {
      const m = new Map(); [['單', 'a'], ['雙', 'b']].forEach(([w, f]) => { const e = raw(`${sx}${w}`); Object.keys(e.byPos || {}).sort((x, y) => x - y).forEach(p => { const x = e.byPos[p]; if (!x || !x.name) return; const u = String(x.school || '').split(/[\/／]/)[0] || '未填單位'; if (!m.has(u)) m.set(u, { a: [], b: [] }); m.get(u)[f].push(x.name); }); });
      if (!m.size) return;
      const blocks = [...m.entries()].sort((x, y) => x[0].localeCompare(y[0], 'zh-Hant')).map(([u, x], i) => { const p = ppl.unit.get(`${sx}|${looseKey(u)}`) || {}, l = [['單打：', x.a.join('、')], ['雙打：', x.b.join('、')]].filter(r => r[1]);
        return { h: 3.4 + l.reduce((q, r) => q + wrap(r[1]), 0), x: table([900, 4300, 900, 2900], [[{ ...cell(`${n2(i)}. 校名：${u}`, { sz: 26 }), span: 4 }], [cell('教練：'), cell(p.coach || ''), cell('領隊：'), cell(p.leader || '')], ...l.map(r => [cell(r[0]), { ...cell(r[1]), span: 3 }])], { border: false, sz: 22, h: 360 }) + gap }; });
      k = chapter(label, 2); if (!ti) toc[first][2] = k; roster('個人賽參賽名單', `（${toCn(ti + 1)}）${label}`, blocks, k, !ti); ti++;
    });
  }
  if (c.sp) { k = chapter('贊助商廣告頁'); out.push(para(run('贊助商廣告頁', { sz: 36, b: true }), { jc: 'center', pb: true, bm: k, style: 'Heading1' })); page++; }
  // 封面與目錄
  const col = (t, v) => para(`${run(`${t}　`, { sz: 24, b: true, color: '14407F' })}${run(v, { sz: 24 })}`, { after: 100, left: 1500, hang: 1500 });
  const days = c.days.filter(Boolean).map(d => roc(d)).join('\n');
  const cover = para('', { before: 1500 }) + para(run(c.title, { sz: 72, b: true, color: '14407F' }), { jc: 'center', after: 200 }) + para(run(CONTEST, { sz: 48, b: true }), { jc: 'center', after: 700 }) + para(run('秩序冊', { sz: 80, b: true }), { jc: 'center', after: 900 })
    + days.split('\n').map(d => para(run(d, { sz: 32 }), { jc: 'center', after: 60 })).join('') + para('', { after: 1500 })
    + col('比賽地點', c.get('venue')) + col('主辦單位', c.get('host')) + col('承辦單位', c.get('org')) + col('指導單位', c.get('adv')) + (c.sp ? col('贊助單位', c.sp) : '');
  let n = 0;
  const tocs = para(run('目錄', { sz: 40, b: true }), { jc: 'center', pb: true, after: 300 }) + toc.map(([lv, t, m, p]) => tocLine(lv === 1 ? `${toCn(++n)}、${t}` : t, m, p, { sz: lv === 1 ? 28 : 26, left: lv === 1 ? 0 : 640, after: 110 })).join('');
  return b.save(cover + tocs + out.join(''));
}
/** 規程在秩序冊裡的頁數（目錄頁碼用；在 Word 更新功能變數後以實際頁碼為準） */
const RULE_PAGES = 4;

/** 循環賽一組：左下角填場次，右上角留給比數 */
function rrTable(g) {
  const n = g.teams.length, w = Math.floor(5600 / n), cols = [420, 1700, ...Array(n).fill(w), 700, 700], sz = n > 3 ? 18 : 20;
  const at = new Map(); g.matches.forEach(m => at.set(`${Math.max(m.ia, m.ib)}|${Math.min(m.ia, m.ib)}`, m.label));
  return table(cols, [
    [{ t: `${g.letter} 組`, span: 2, vm: 'restart' }, ...g.teams.map((_, i) => String(i + 1)), { t: '勝場', vm: 'restart' }, { t: '名次', vm: 'restart' }],
    [{ t: '', span: 2, vm: 'cont' }, ...g.teams.map(t => ({ t: t || '', sz })), { t: '', vm: 'cont' }, { t: '', vm: 'cont' }],
    ...g.teams.map((t, i) => [String(i + 1), { t: t || '', sz }, ...g.teams.map((_, j) => (i === j ? { t: '', diag: true, fill: 'EDEDED' } : i > j ? at.get(`${i}|${j}`) || '' : '')), '', '']),
  ], { h: 360, sz: 20 });
}

/** 時間表的格子：每天一份 { title, evs, rows: [{ t, cells: [null | { t, span, cont }] }] }；跨時段的格子 span 大於 1，後面幾列是 cont */
export function timeGrid(slots, dates) {
  const WD = '日一二三四五六', NAME = { 社團: '社會組' };
  const range = x => (x.draw ? '決賽抽籤' : x.f ? (x.from === x.to ? `決${x.from}` : `決${x.from}-${x.to}`) : x.from === x.to ? toCn(x.from) : `${toCn(x.from)}~${toCn(x.to)}`);
  return [...new Set(slots.map(x => x.d))].sort().map(d => {
    const L = slots.filter(x => x.d === d), evs = ['男單', '女單', '男雙', '女雙', '男團', '女團', '社團'].filter(ev => L.some(x => x.ev === ev));
    const cut = [...new Set(L.flatMap(x => [x.s, x.e]))].sort(), day = dates[d - 1] ? new Date(`${dates[d - 1]}T00:00`) : null;
    const rows = cut.slice(0, -1).map((a, i) => ({ a, e: cut[i + 1] }));
    return { title: day ? `${day.getMonth() + 1} 月 ${day.getDate()} 日（${WD[day.getDay()]}）` : `第${toCn(d)}天`, evs, names: evs.map(ev => NAME[ev] || ev),
      rows: rows.map(r => ({ t: `${r.a}-${r.e}`, cells: evs.map(ev => { const x = L.find(y => y.ev === ev && y.s <= r.a && y.e > r.a); if (!x) return null; return x.s === r.a ? { t: range(x), span: rows.filter(q => q.a >= x.s && q.a < x.e).length } : { t: '', cont: true }; }) })) };
  });
}
/** 秩序冊用的時間表 */
const timeTables = (slots, dates) => timeGrid(slots, dates).map(g => para(run(g.title, { sz: 26, b: true }), { before: 200, after: 80 })
  + table([1600, ...g.evs.map(() => Math.floor(7400 / g.evs.length))], [['時間', ...g.names], ...g.rows.map(r => [r.t, ...r.cells.map(x => (!x ? '' : x.cont ? { t: '', vm: 'cont' } : { t: x.t, vm: x.span > 1 ? 'restart' : undefined }))])], { h: 380, sz: 20, head: 1 })).join('');
