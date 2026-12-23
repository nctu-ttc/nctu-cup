// 官網與管理首頁共用：公告類別、某一屆成績的呈現、頒獎照片的資料位置
import { ANN_ORDER, ANN_NAME } from '../live/js/model.js';
import { icon } from '../live/js/ui.js';
import { toCn } from '../js/util.js';
import { histKey } from '../live/js/history.js';
import { esc } from './md.js';
import { CUR_ED, REG_ROOT, ARCHIVED } from '../live/js/config.js';

export const CATS = ['報名', '賽程', '成績', '其他'];
/** 公告的類別：以前的「公告」併入「其他」 */
export const catOf = c => (!c || c === '公告' ? '其他' : c);
/** 目前用得到的類別：預設的加上管理員自己新增的，「其他」排最後 */
export const catList = list => [...new Set([...CATS.slice(0, -1), ...list.map(x => catOf(x.c)), '其他'])].sort((a, b) => (a === '其他') - (b === '其他'));
export const FB_URL = 'https://www.facebook.com/p/%E4%BA%A4%E5%A4%A7%E7%9B%83%E5%85%A8%E5%9C%8B%E5%A4%A7%E5%B0%88%E6%A0%A1%E9%99%A2%E6%A1%8C%E7%90%83%E9%8C%A6%E6%A8%99%E8%B3%BD-100054286609627/';
/** 臉書圖示（藍底白字） */
export const FB_ICON = '<svg class="icon fbi" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="12" fill="#1877F2"/><path d="M14.6 23.7v-8.1h2.7l.5-3.2h-3.2v-2c0-.9.4-1.7 1.8-1.7h1.4V5.9s-1.3-.2-2.5-.2c-2.6 0-4.2 1.5-4.2 4.4v2.3H8.4v3.2h2.6v8.1z" fill="#fff" stroke="none"/></svg>';
export const edNum = ed => { for (let n = 1; n <= 60; n++) if (`第${toCn(n)}屆` === ed) return n; return 0; };
/** 頒獎照片：awardthumb/屆/項目 是縮圖（列表用），awardimg/屆/項目 是原圖（點開才載入） */
export const awardPath = (kind, edition, ev) => `award${kind}/${histKey(edition)}${ev ? `/${ev}` : ''}`;

/** 頒獎照片說明用的短名稱 */
export const EV_SHORT = { 男單: '大專男單', 女單: '大專女單', 男雙: '大專男雙', 女雙: '大專女雙', 男團: '大專男團', 女團: '大專女團', 社團: '社團' };

/**
 * 某一屆的成績（冠亞季），內文寫 {{results:第十三屆}} 時用，歷屆成績也用。名次文字在上，頒獎照片在下。
 * opt.thumbs：{ 項目: 縮圖 }；opt.mark：搜尋字詞要標示；opt.only：只列有搜尋到的項目。完整賽程的連結由公告內文自己加
 */
export function resultsHtml(hist, edition, base, opt = {}) {
  const y = hist.find(h => h.edition === edition);
  if (!y) return `<p class="muted">${esc(edition)}成績還沒公布。</p>`;
  const th = opt.thumbs || {}, key = opt.mark || '';
  const mark = v => (key && v.includes(key) ? esc(v).split(esc(key)).join(`<mark>${esc(key)}</mark>`) : esc(v));
  const evs = ANN_ORDER.filter(ev => (y.p[ev] || []).length && (!opt.only || y.p[ev].some(([, v]) => v.includes(key))));
  const ph = evs.filter(ev => th[ev]);
  const champ = ev => ((y.p[ev] || []).find(([l]) => l === '冠軍') || [])[1] || '';
  return `<div class="sres"><div class="agrid">${evs.map(ev => `<div class="ab"><h3>${ANN_NAME[ev]}</h3>${y.p[ev].map(([l, v]) => `<div class="al"><span class="lb">${esc(l)}</span><span>${mark(v)}</span></div>`).join('')}</div>`).join('')}</div>
    ${ph.length ? `<div class="sphs">${ph.map(ev => `<button class="sph" data-full="${esc(edition)}|${ev}"><img src="${th[ev]}" alt="${esc(edition)}${ANN_NAME[ev]}頒獎" loading="lazy"><span>${EV_SHORT[ev]}　冠軍　${esc(champ(ev))}</span></button>`).join('')}</div>` : ''}</div>`;
}

/** 一筆住宿的多段心得：新的存在 notes（{c 心得, r 誰住過, ts}），舊資料的 c、r 當成第一段 */
export const stayNotes = x => {
  const l = Object.values((x && x.notes) || {}).filter(o => o && (o.c || o.r)).sort((a, b) => (a.ts || 0) - (b.ts || 0));
  return l.length ? l : (x && (x.c || x.r) ? [{ c: x.c || '', r: x.r || '' }] : []);
};

/** 交通資訊的預設內容；管理首頁可修改（存在 site/info） */
export const INFO_DEFAULT = {
  name: '國立陽明交通大學 光復校區 體育館',
  addr: '新竹市東區大學路1001號',
  map: '新竹市東區大學路1001號',
  url: 'https://maps.app.goo.gl/pPDhbHR5ALHLuk757',
  b: `### 開車
- 中山高 95A 新竹交流道，接大學路，由北大門進入
- 中山高 95B 科學園區交流道，接新安路，由南大門進入
- 可於報名時申請停車證，一車一張 $50、可停一日；或依校園停車計時收費（$30／小時）

### 台鐵新竹站
- 市區公車 2 路，光復校區大禮堂下車
- 藍線 1 區公車，過溝站下車，沿大學路步行進校

### 高鐵新竹站
- 轉乘公車或計程車到光復校區

### 客運
- 豪泰客運 2011（新竹往返臺北），南大門站下車`,
};

// ---------------- 本屆進度 ----------------
const md = s => { const t = new Date(/T/.test(s) ? s : `${s}T00:00`); return Number.isNaN(t.getTime()) ? '' : `${t.getMonth() + 1}/${t.getDate()}`; };
const mdt = s => (/T/.test(s || '') ? `${md(s)} ${s.slice(11, 16)}` : md(s));
const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const STEPS = ['公開本屆日期', '公開報名時段', '報名中', '報名截止，賽程準備中', '賽程公布', '比賽當天', '比賽結束'];
const schedUrl = (base, n) => (n && n !== CUR_ED && ARCHIVED.includes(n) ? `${base}live/?ed=${n}` : `${base}live/`);

/**
 * 首頁的本屆進度，依序：1 公開日期 → 2 公開報名時段 → 3 報名中 → 4 報名截止、賽程準備中 → 5 賽程公布 → 6 比賽當天 → 7 比賽結束。
 * 1、2 在管理首頁按公開（show.d、show.r）；5 是大會台按公開（meta.open）；3、4、6、7 依時間自動切換。第 7 步首頁不顯示卡片。
 * 日期與報名時段讀報名管理的設定（reg），比賽開始後以大會台的日期（meta.dates）為準。
 * 回傳 { n 第幾步, tag, h, p, b 按鈕 [[網址, 文字, 圖示]], ed, dates }；ed、dates 是首頁大圖上的屆數與日期。
 */
export function stageOf({ meta: m = {}, reg, show, base, resultNews = () => null, now = Date.now(), t = todayStr() }) {
  const r = reg || {}, sh = show || {}, tl = r.timeline || {};
  const liveEd = m.edition || `第${toCn(CUR_ED)}屆`, regN = Number(String(REG_ROOT).slice(1)) || CUR_ED;
  const ld = (m.dates || []).filter(Boolean), done = ld.length > 0 && t > ld[ld.length - 1], same = regN === CUR_ED;
  const at = s => (s ? new Date(/T/.test(s) ? s : `${s}T00:00`).getTime() : NaN);
  const live = { ed: liveEd, dates: ld };
  const sched = [`${base}live/`, '賽程', 'bracket'], regB = [`${base}reg/`, '報名', 'edit'], faqB = [`${base}faq/`, '常見問題', 'help'];
  if (ld.includes(t)) return { ...live, n: 6, tag: '進行中', h: `${liveEd}比賽進行中`, p: '比分與桌況即時更新', b: [[`${base}live/`, '即時賽程', 'bracket'], [`${base}live/lineup.html`, '填寫點單', 'edit']] };
  if ((same || done) && !(same && done)) {
    const ued = same ? liveEd : r.edition || `第${toCn(regN)}屆`, ud = same && ld.length ? ld : (r.dates || []).filter(Boolean);
    const up = { ed: ued, dates: ud }, when = ud.map(md).join('、'), before = !ud.length || t < ud[0];
    if (same && m.open && before) return { ...up, n: 5, tag: '賽程公布', h: `${ued}賽程已公布`, p: when ? `比賽日期 ${when}` : '', b: [sched] };
    if (sh.r && tl.open) {
      if (now < at(tl.open)) return { ...up, n: 2, tag: '即將報名', h: `${ued}報名 ${mdt(tl.open)} 開始`, p: `報名截止 ${mdt(tl.close)}`, b: [regB, faqB] };
      if (now < at(tl.close)) return { ...up, n: 3, tag: '報名中', h: `${ued}開放報名`, p: `報名截止 ${mdt(tl.close)}`, b: [regB, faqB] };
      if (before) return { ...up, n: 4, tag: '報名截止', h: `${ued}報名已截止`, p: tl.publish ? `預計 ${md(tl.publish)} 公布賽程` : '賽程準備中', b: [] };
    }
    if (sh.d && ud.length) return { ...up, n: 1, tag: '日期公布', h: `${ued}比賽日期 ${when}`, p: '報名時段將另行公布', b: [] };
  }
  if (done) {
    const rn = resultNews(liveEd);
    return { ...live, n: 7, tag: '已結束', h: `${liveEd}已結束`, p: '', b: [[rn ? `${base}news/?id=${encodeURIComponent(rn.id)}` : `${base}records/#e${edNum(liveEd)}`, '成績公告', 'trophy'], [schedUrl(base, edNum(liveEd)), '賽程紀錄', 'bracket']] };
  }
  if (ld.length && t < ld[0]) return { ...live, n: m.open ? 5 : 4, tag: m.open ? '賽程公布' : '報名截止', h: `${liveEd}${m.open ? '賽程已公布' : '賽程準備中'}`, p: `比賽日期 ${ld.map(md).join('、')}`, b: m.open ? [sched] : [] };
  return null;
}

/**
 * 首頁的「報名」「賽程」兩顆大按鈕：{ reg, sched }，各是 { t 文字, h 網址（沒有＝灰色不能按）, s 小字, badge }。
 * 依本屆進度（stageOf）決定，規則見管理首頁「官網本屆進度」與代改清單。
 */
export function heroButtons(ctx) {
  const { meta: m = {}, reg, show, base, now = Date.now(), t = todayStr() } = ctx;
  const r = reg || {}, sh = show || {}, tl = r.timeline || {}, sg = stageOf(ctx), n = sg ? sg.n : 0;
  const at = s => (s ? new Date(/T/.test(s) ? s : `${s}T00:00`).getTime() : NaN);
  const regN = Number(String(REG_ROOT).slice(1)) || CUR_ED, same = regN === CUR_ED;
  const liveEd = m.edition || `第${toCn(CUR_ED)}屆`;
  // 報名
  let regB = { t: '報名', s: '報名尚未開放' };
  if (n === 6) regB = { t: '填寫點單', h: `${base}live/lineup.html`, s: '比賽當天' };
  else if (n >= 1 && n <= 5 && sh.r && tl.open) {
    if (now < at(tl.open)) regB = { t: '報名', s: `${mdt(tl.open)} 開放` };
    else if (now < at(tl.close)) regB = { t: '我要報名', h: `${base}reg/#reg`, s: `${mdt(tl.close)} 截止` };
    else regB = { t: '報名紀錄', h: `${base}reg/#rec`, s: '報名已截止' };
  }
  // 賽程
  let schedB;
  if (n === 6) schedB = { t: '即時賽程', h: `${base}live/`, badge: '進行中' };
  else if (n === 5) schedB = { t: `${sg.ed}賽程`, h: `${base}live/`, s: '賽程已公布' };
  else if (n >= 1 && n <= 4) schedB = { t: '賽程', s: n === 4 && tl.publish ? `預計 ${md(tl.publish)} 公布` : '賽程尚未公布' };
  else if (same && !(m.dates || []).filter(Boolean).length && ARCHIVED.length) {
    // 封存換屆後、還沒公開新一屆：連到上一屆的賽程紀錄
    const prev = Math.max(...ARCHIVED.filter(x => x < CUR_ED));
    schedB = Number.isFinite(prev) ? { t: `第${toCn(prev)}屆賽程`, h: `${base}live/?ed=${prev}` } : { t: '賽程', s: '賽程尚未公布' };
  } else schedB = { t: `${liveEd}賽程`, h: `${base}live/` };
  return { reg: regB, sched: schedB };
}

/** 首頁的時間軸：公開報名時段後才出現，比賽開始後不顯示。回傳 HTML 或 '' */
export function timelineHtml(ctx) {
  const { reg, show, now = Date.now() } = ctx;
  const r = reg || {}, sh = show || {}, tl = r.timeline || {}, sg = stageOf(ctx), n = sg ? sg.n : 0;
  if (!sh.r || !tl.open || !tl.close || n < 2 || n > 5) return '';
  return tlCore(tl, (sg.dates && sg.dates.length ? sg.dates : (r.dates || [])).filter(Boolean), now);
}
/** 報名頁的時間軸：有報名期程就顯示，比賽日過了不顯示 */
export function regTimelineHtml(settings, now = Date.now()) {
  const s = settings || {}, tl = s.timeline || {}, dates = (s.dates || []).filter(Boolean);
  if (!tl.open || !tl.close || (dates.length && todayStr() >= dates[0])) return '';
  return tlCore(tl, dates, now);
}
function tlCore(tl, dates, now) {
  const at = s => (s ? new Date(/T/.test(s) ? s : `${s}T00:00`).getTime() : NaN);
  const pts = [['開始報名', tl.open], ['報名截止', tl.close], ['賽程公布', tl.publish], ['比賽', dates[0]]].filter(([, v]) => v && !Number.isNaN(at(v)));
  if (pts.length < 2) return '';
  const n = pts.length, label = v => (/T/.test(v) ? mdt(v) : md(v));
  // 各點等距排列；今天落在哪兩點之間，就依比例填到那一段
  let k = -1; pts.forEach(([, v], i) => { if (at(v) <= now) k = i; });
  const frac = k >= 0 && k < n - 1 ? (now - at(pts[k][1])) / (at(pts[k + 1][1]) - at(pts[k][1])) : 0;
  const fill = k < 0 ? 0 : Math.min(100, ((k + frac) / (n - 1)) * 100);
  const next = k + 1, cls = i => (i <= k ? 'past' : i === next ? 'next' : '');
  const CHECK = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-6.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  return `<div class="stl" role="img" aria-label="${pts.map(([l, v]) => `${l} ${label(v)}`).join('，')}">
    <div class="stlw" style="--n:${n}"><div class="stlt"><div class="stlfill" style="width:${fill}%"></div>${k >= 0 && k < n - 1 ? `<div class="stlnow" style="left:${fill}%" title="今天"></div>` : ''}</div>
      ${pts.map(([l, v], i) => `<div class="stls ${cls(i)}"><span class="stll">${l}</span><i>${i <= k ? CHECK : ''}</i><b>${label(v)}</b></div>`).join('')}</div>
    <ol class="stlm">${pts.map(([l, v], i) => `<li class="${cls(i)}"><i>${i <= k ? CHECK : ''}</i><span>${l}</span><b>${label(v)}</b></li>`).join('')}</ol></div>`;
}
