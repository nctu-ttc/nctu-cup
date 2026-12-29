// 至少賽前一天要印的文件裡，和籤表或現場有關的幾種：臨時學生證、點單說明、籤表、時間表、桌號、場地標示、影印清單
import { esc, toast } from '../live/js/ui.js';
import { openPrint, fname, fullTitle } from '../live/js/docs.js';
import { lineupSheetsHtml } from '../live/js/luprint.js';
import { teamKey } from '../live/js/store.js';
import { toCn } from '../js/util.js';
import { drawTree, treePages, timeGrid, LABEL } from './papers.js';

const base = new URL('../live/', import.meta.url).href;

/** 臨時學生證：A4 一張四份，左邊大會存根、右邊選手存根 */
export function studentCards(s, ed) {
  const t = `${ed}交大盃`, half = w => `<div class="h"><p class="t">${esc(t)}　臨時學生證（${w}存根）</p><p>學校：</p><p>姓名：</p></div>`;
  openPrint(fname({ edition: ed }, '黑白', 'A4', 1, '臨時學生證'), `@page { size: A4 portrait; margin: 0; } body { color: #000; } .pg { height: 296mm; padding: 10mm 8mm; display: grid; grid-template-rows: repeat(4, 1fr); gap: 8mm; }
    .c { display: grid; grid-template-columns: 1fr 1fr; border: 0.35mm solid #000; } .h { padding: 4mm 5mm; font-size: 14pt; } .h + .h { border-left: 0.35mm dashed #000; } .h p { margin: 0 0 7mm; } .h .t { font-size: 11pt; font-weight: 700; white-space: nowrap; }`,
  `<div class="pg">${`<div class="c">${half('大會')}${half('選手')}</div>`.repeat(4)}</div>`);
}

/** 線上點單說明：每隊一張，和簽到處印的同一份 */
export async function lineupSheets(D, acl) {
  const list = ['男團', '女團', '社團'].flatMap(ev => { const e = D.events.find(x => x.name === ev); return e ? e.groups.flatMap(g => g.teams.map((team, i) => ({ g, team, i }))).filter(x => x.team).map(({ g, team, i }) => {
    const a = (acl || {})[teamKey(ev, team)] || {}, of = r => Object.entries(a).filter(([, v]) => v === r).map(([k]) => k.replace(/,/g, '.'));
    return { ev, team, pos: `${g.letter}-${i + 1}`, owner: of('owner')[0] || '', editors: [...of('owner').slice(1), ...of('editor')] };
  }) : []; });
  if (!list.length) { toast('沒有團體賽隊伍'); return; }
  const svg = await fetch(`${base}img/lineup-qr.svg`).then(r => r.text());
  const html = lineupSheetsHtml(list, `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`).replace('</body>', () => `<script src="${base}js/print.js" data-auto="400"></script></body>`);
  window.open(URL.createObjectURL(new Blob([html], { type: 'text/html' })), '_blank');
}

/** 籤表的每一頁：團體賽預賽循環表、決賽籤表、個人賽籤表；draw 為 false 時只算頁數 */
export function chartPages(D, draw = true) {
  const E = n => D.events.find(e => e.name === n), out = [], S = 3;
  const tree = (ms, title, leaf) => {
    const T = treePages(ms); if (!T.top) return;
    const put = (root, stop, t, last) => out.push(draw ? { t, last, img: drawTree(T.byNum, root, leaf, stop, S).cv.toDataURL('image/png') } : { t });
    T.parts.forEach((x, i) => put(x, new Set(), `${title}（${toCn(i + 1)}）`));
    put(T.top, T.stop, T.parts.length ? `${title}　${T.parts.length === 2 ? '冠亞賽' : `${toCn(T.parts.length)}強`}` : title, true);
  };
  ['男團', '女團', '社團'].map(E).filter(Boolean).forEach(e => {
    const gs = e.groups.slice();
    while (gs.length) { const pg = []; let h = 0; while (gs.length && (!pg.length || h + gs[0].teams.length + 3 <= 36)) { h += gs[0].teams.length + 3; pg.push(gs.shift()); } out.push({ t: `${LABEL[e.name]}　預賽`, groups: pg }); }
    const mark = e.final && e.final.mark, fs = e.matches.filter(m => m.stage === 'F');
    if (fs.length) tree(fs, `${LABEL[e.name]}　決賽`, (x, p) => [`${(mark && mark.get(p)) || ''} ${p}`]);
  });
  ['男單', '男雙', '女單', '女雙'].map(E).filter(Boolean).forEach(e => tree(e.matches, LABEL[e.name], (x, p) => [(x && x.school) || '', (x && x.name) || '', String(p)]));
  return out;
}
function groupHtml(g) {
  const at = new Map(); g.matches.forEach(m => at.set(`${Math.max(m.ia, m.ib)}|${Math.min(m.ia, m.ib)}`, m.label));
  return `<table class="g"><colgroup><col style="width:7mm"><col style="width:34mm">${g.teams.map(() => '<col>').join('')}<col style="width:12mm"><col style="width:12mm"></colgroup><tr><th rowspan="2" colspan="2" class="n">${esc(g.letter)} 組</th>${g.teams.map((_, i) => `<td>${i + 1}</td>`).join('')}<th rowspan="2" class="w">勝場</th><th rowspan="2" class="w">名次</th></tr><tr>${g.teams.map(t => `<td>${esc(t || '')}</td>`).join('')}</tr>
    ${g.teams.map((t, i) => `<tr><td class="i">${i + 1}</td><td class="n">${esc(t || '')}</td>${g.teams.map((_, j) => `<td class="${i === j ? 'x' : ''}">${i > j ? esc(at.get(`${i}|${j}`) || '') : ''}</td>`).join('')}<td></td><td></td></tr>`).join('')}</table>`;
}
// A3 用 A4 的版面放大 1.414 倍
const MM = { A3: 420, B4: 364, A4: 297, B5: 257 }, big = size => (MM[size] || 297) / 297, css = size => (/^B/.test(size) ? `JIS-${size}` : size);
export function charts(s, D, size) {
  const ps = chartPages(D); if (!ps.length) { toast('還沒有籤表'); return; }
  openPrint(fname(s, '黑白', size, ps.length, '籤表'), `@page { size: ${css(size)} portrait; margin: 0; } body { color: #000; } .pg { zoom: ${big(size)}; width: 210mm; height: 296mm; padding: 14mm 16mm 8mm; page-break-after: always; overflow: hidden; } .pg:last-child { page-break-after: auto; }
    h1 { font-size: 16pt; margin: 0 0 4mm; } .rk { float: right; font-size: 11pt; line-height: 1.7; width: 45mm; } img { display: block; clear: both; max-width: 178mm; max-height: 238mm; } .pg.p img { max-height: 258mm; }
    .g { width: 100%; border-collapse: collapse; table-layout: fixed; margin-bottom: 4mm; font-size: 9.5pt; } .g :is(td, th) { border: 0.25mm solid #000; text-align: center; height: 6mm; font-weight: 400; padding: 0 1mm; } .g .n { width: 34mm; } .g .i { width: 7mm; } .g .w { width: 12mm; } .g .x { background: #e4e4e4; -webkit-print-color-adjust: exact; print-color-adjust: exact; }`,
  ps.map(p => `<section class="pg ${p.last ? '' : 'p'}">${p.last ? '<div class="rk">冠軍：<br>亞軍：<br>季軍：<br>季軍：</div>' : ''}<h1>${esc(p.t)}</h1>${p.groups ? p.groups.map(groupHtml).join('') : `<img src="${p.img}" alt="">`}</section>`).join(''));
}

/** 賽程時間表：彩色，牆上公告 */
export function timeSheet(s, size) {
  const slots = (s.sched || {}).slots || []; if (!slots.length) { toast('還沒有時間表'); return; }
  const col = ev => (/^男/.test(ev) ? '#dbe7f7' : /^女/.test(ev) ? '#fde3e3' : '#fff1c4');
  const day = g => `<h2>${esc(g.title)}</h2><table><thead><tr><th class="t">時間</th>${g.names.map((n, i) => `<th style="background:${col(g.evs[i])}">${esc(n)}</th>`).join('')}</tr></thead><tbody>${g.rows.map(r => `<tr><td class="t">${r.t}</td>${r.cells.map((x, i) => (!x ? '<td></td>' : x.cont ? '' : `<td rowspan="${x.span}" style="background:${col(g.evs[i])}">${esc(x.t)}</td>`)).join('')}</tr>`).join('')}</tbody></table>`;
  openPrint(fname(s, '彩色', size, 1, '賽程時間表'), `@page { size: ${css(size)} portrait; margin: 0; } * { -webkit-print-color-adjust: exact; print-color-adjust: exact; } body { color: #000; } .pg { zoom: ${big(size)}; width: 210mm; padding: 12mm; } h1 { font-size: 20pt; text-align: center; margin: 0; } h2 { font-size: 14pt; margin: 6mm 0 2mm; }
    table { width: 100%; border-collapse: collapse; table-layout: fixed; font-size: 11pt; } th, td { border: 0.3mm solid #000; text-align: center; height: 8mm; padding: 0 1mm; } .t { width: 28mm; font-weight: 700; } .nt { font-size: 10pt; margin: 4mm 0 0; }`,
  `<div class="pg"><h1>${esc(fullTitle(s))}　賽程時間表</h1>${timeGrid(slots, s.dates || []).map(day).join('')}<p class="nt">本表為預定時間，請於比賽前一小時到場，並留意大會廣播。</p></div>`);
}

/** 桌號：A4 橫式一張一個號碼 */
export function tableNumbers(s) {
  const n = s.tables || 24;
  openPrint(fname(s, '黑白', 'A4', n, '桌號', true), `@page { size: A4 landscape; margin: 0; } body { color: #000; } .p { height: 209mm; display: flex; align-items: center; justify-content: center; font-size: 440pt; font-weight: 700; line-height: 1; page-break-after: always; overflow: hidden; } .p:last-child { page-break-after: auto; }`,
    Array.from({ length: n }, (_, i) => `<div class="p">${i + 1}</div>`).join(''));
}

/** 場地標示：[文字（可換行）, 張數, 直式] */
export const SIGNS = {
  白: [['男廁'], ['女廁'], ['飲水機'], ['製冰機'], ['陽明交大\n用餐區'], ['失物招領', 1, true]],
  黃: [['簽到處'], ['大會台'], ['醫護站'], ['一樓請勿飲食\n如需飲食\n請至二樓看台區', 4]],
};
export const signCount = k => SIGNS[k].reduce((a, x) => a + (x[1] || 1), 0);
export function signs(ed, k) {
  const one = ([t, , up]) => { const L = t.split('\n'), w = Math.max(...L.map(x => x.length)), pt = Math.floor(up ? 700 / w : Math.min(740 / w, 470 / L.length)); return `<div class="s ${up ? 'up' : ''}" style="font-size:${pt}pt">${L.map(esc).join('<br>')}</div>`; };
  openPrint(fname({ edition: ed }, '黑白', 'A4', signCount(k), `場地標示_${k}紙`), `@page { size: A4 landscape; margin: 0; } @page up { size: A4 portrait; margin: 0; } body { color: #000; }
    .s { width: 297mm; height: 209mm; display: flex; align-items: center; justify-content: center; text-align: center; font-weight: 700; line-height: 1.2; page-break-after: always; overflow: hidden; } .s:last-child { page-break-after: auto; } .s.up { page: up; width: 210mm; height: 296mm; writing-mode: vertical-rl; }`,
  SIGNS[k].flatMap(x => Array(x[1] || 1).fill(one(x))).join(''));
}

/** 影印清單：拿去影印店或交給教練時對照 */
export function printList(ed, rows) {
  openPrint(fname({ edition: ed }, '黑白', 'A4', 1, '影印清單'), `@page { size: A4 portrait; margin: 12mm; } body { color: #000; } h1 { font-size: 16pt; margin: 0 0 1mm; } p { margin: 0 0 4mm; font-size: 10.5pt; } table { width: 100%; border-collapse: collapse; font-size: 10pt; } th, td { border: 0.25mm solid #000; padding: 1.5mm 1.2mm; text-align: left; } th { white-space: nowrap; } td:last-child { min-width: 18mm; } th { background: #eee; } .c { text-align: center; } i { display: inline-block; width: 4mm; height: 4mm; border: 0.3mm solid #000; } i.k { background: #000; }`,
  `<h1>${esc(ed)}交大盃　影印清單</h1><p>印前先核對內容，並和往年的檔案比較。</p><table><thead><tr><th>檢查</th><th>完成</th><th>文件</th><th>用途</th><th>印刷</th><th>大小</th><th>紙色</th><th>每份</th><th>份數</th><th>影印</th><th>負責人</th></tr></thead><tbody>${rows.map(r => `<tr><td class="c"><i class="${r.chk ? 'k' : ''}"></i></td><td class="c"><i class="${r.ok ? 'k' : ''}"></i></td><td>${esc(r.name)}${r.note ? `<br><small>${esc(r.note)}</small>` : ''}</td><td>${r.grp === r.name ? '' : esc(r.grp)}</td><td>${esc(r.color)}</td><td>${esc(r.size)}</td><td>${esc(r.paper)}</td><td class="c">${r.pages ? `${r.pages} 張` : ''}</td><td class="c">${esc(r.q)}</td><td>${esc(r.w)}</td><td>${esc(r.by)}</td></tr>`).join('')}</tbody></table>`);
}
