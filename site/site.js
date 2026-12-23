// 交大盃官方網站（公開）：首頁、公告、歷屆成績、常見問題、交通與住宿、失物招領。資料用 REST 讀，不開即時連線。
// 公告在 news（內文圖片 newsimg、列表縮圖 newsthumb）；名次在 history，頒獎照片在 awardthumb／awardimg；
// 首頁的本屆進度看大會台的比賽設定、報名管理的日期與報名期程，以及管理首頁按的公開（site/show）；
// 常見問題讀報名系統的 Q&A；交通資訊在 site/info、往年選手住宿在 site/stay（管理首頁編輯）。
import { FIREBASE, ROOT, CUR_ED, REG_ROOT, ARCHIVED } from '../live/js/config.js';
import { lostItems, lostCard, lostNoteHtml } from '../live/js/lost.js';
import { icon } from '../live/js/ui.js';
import { mergeHistory, histKey } from '../live/js/history.js';
import { toCn } from '../js/util.js';
import { defaultSettings } from '../reg/js/model.js';
import { mdHtml, esc, plain, firstImg, splitBody, fileSize } from './md.js';
import { catOf, catList, FB_URL, resultsHtml, edNum, awardPath, INFO_DEFAULT, stageOf, stayNotes, heroButtons, timelineHtml } from './site-data.js';
import { mountChrome, setHist, edUrl } from './chrome.js';

const MAIL = 'nctuttc@gmail.com';
const GMAIL = `https://mail.google.com/mail/?view=cm&fs=1&to=${MAIL}`;
const base = new URL('../', import.meta.url).href;
const page = document.documentElement.dataset.page || 'home';
const $ = s => document.querySelector(s);
const get = p => fetch(`${FIREBASE.databaseURL}/${encodeURI(p)}.json`).then(r => (r.ok ? r.json() : null)).catch(() => null);
const parse = v => { try { return typeof v === 'string' ? JSON.parse(v) : v || {}; } catch (e) { return {}; } };

const data = { stay: {}, news: null, thumb: {}, img: {}, hist: mergeHistory(null), meta: {}, reg: null, show: {}, award: {}, info: null };
const fmtD = d => String(d || '').replace(/-/g, '.');
const schedUrl = n => (n && n !== CUR_ED && ARCHIVED.includes(n) ? `${base}live/?ed=${n}` : `${base}live/`);
const edName = n => `第${toCn(n)}屆`;

const newsList = () => Object.entries(data.news || {}).map(([id, x]) => ({ id, ...x })).filter(x => !x.draft).sort((a, b) => String(b.d).localeCompare(String(a.d)) || (b.ts || 0) - (a.ts || 0));
/** 某屆的成績公告 */
const resultNews = ed => newsList().find(x => String(x.b || '').includes(`{{results:${ed}}}`));

// ---------------- 頁首、頁尾（共用，見 chrome.js） ----------------
const BANNER = { news: '公告', records: '歷屆成績', faq: '常見問題', info: '交通與住宿', lost: '失物招領' };
function shell(inner, banner) {
  mountChrome({ page, banner: banner !== undefined ? banner : (BANNER[page] ? { title: BANNER[page] } : null) });
  if (inner !== undefined) $('#main').innerHTML = inner;
  reveal();
}
/** 捲到才淡入（只播一次；系統設定減少動態效果時不播） */
// 已經淡入過的卡片：重畫時直接顯示，不再播一次
let rio = null;
const shown = new Set();
function reveal() {
  if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) { document.querySelectorAll('.rv').forEach(el => el.classList.add('in')); return; }
  if (!rio) rio = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); shown.add(e.target.dataset.k); rio.unobserve(e.target); } }), { rootMargin: '0px 0px -40px 0px' });
  document.querySelectorAll('.rv:not(.in)').forEach((el, i) => { el.style.transitionDelay = `${Math.min(i, 6) * 60}ms`; rio.observe(el); });
}

/** 標題，有標屆數時前面放小標籤 */
const ttl = x => { const e = splitBody(x.b).ed; return `${e ? `<span class="ned">${esc(e)}</span>` : ''}${esc(x.t)}`; };
/** 列表縮圖一張一張讀（資料庫不開放整批下載），讀到再畫一次 */
function card(x) {
  const k = firstImg(x.b), src = k && data.thumb[k];
  if (k && !(k in data.thumb) && page !== 'records') { data.thumb[k] = ''; get(`newsthumb/${k}`).then(v => { if (v) { data.thumb[k] = v; draw(); } }); }
  return `<a class="ncard rv ${shown.has(x.id) ? 'in' : ''}" data-k="${esc(x.id)}" href="${base}news/?id=${encodeURIComponent(x.id)}">${src ? `<span class="nci"><img src="${src}" alt="" loading="lazy"></span>` : ''}<div><div class="nmeta"><span class="ncat">${esc(catOf(x.c))}</span>${fmtD(x.d)}</div><h3>${ttl(x)}</h3><p>${esc(plain(x.b, 70))}</p><span class="nmore">閱讀更多${icon('arrowright')}</span></div></a>`;
}

// ---------------- 首頁：兩顆大按鈕＋時間軸＋最新公告 ----------------
const ctxOf = () => ({ meta: data.meta, reg: data.reg, show: data.show, base, resultNews });
const bigBtn = x => (x.h ? `<a class="sbig" href="${x.h}"><span><b>${esc(x.t)}${x.badge ? `<em>${esc(x.badge)}</em>` : ''}</b>${x.s ? `<small>${esc(x.s)}</small>` : ''}</span></a>`
  : `<span class="sbig off" aria-disabled="true"><span><b>${esc(x.t)}</b><small>${esc(x.s || '')}</small></span></span>`);
/** 線條版首頁公告旁的圖：斜放的球桌與兩球來回的路線，全部是 45 度細線 */
const LINE_ART = `<svg class="lart" viewBox="0 0 760 620" preserveAspectRatio="xMaxYMid meet" aria-hidden="true"><g fill="none">
  <g class="l-table"><path pathLength="1" d="M60 400L390 70L573 253L243 583Z"/><path pathLength="1" d="M60 400v14L243 597L573 267v-14"/><path pathLength="1" d="M151.5 491.5L481.5 161.5"/><path pathLength="1" d="M390 70L1000 -540M573 253L1400 -574"/></g>
  <g class="l-net"><path pathLength="1" d="M215 225v-44L418 384v44"/><path pathLength="1" d="M215 203L418 406M215 225L418 428"/></g>
  <path class="l-sky" pathLength="1" d="M70 310L190 430L400 220L440 260L1240 -540"/>
  <path class="l-gold" pathLength="1" d="M1240 840L600 200L430 370L300 240L180 360L50 230"/></g>
  <g class="l-dots"><circle cx="190" cy="430" r="4"/><circle cx="440" cy="260" r="4"/><circle cx="430" cy="370" r="4"/><circle cx="180" cy="360" r="4"/></g>
  <circle class="l-ball" r="9"/></svg>`;
const LINE = document.documentElement.dataset.skin === 'line';
/** 線條版的公告：一列一則，縮圖在右 */
function rowCard(x) {
  const k = firstImg(x.b), src = k && data.thumb[k];
  if (k && !(k in data.thumb)) { data.thumb[k] = ''; get(`newsthumb/${k}`).then(v => { if (v) { data.thumb[k] = v; draw(); } }); }
  return `<a class="lrow ${src ? 'pic' : ''}" href="${base}news/?id=${encodeURIComponent(x.id)}"><span><span class="lrm"><time>${fmtD(x.d)}</time>${esc(catOf(x.c))}</span><h3>${ttl(x)}</h3><p>${esc(plain(x.b, 60))}</p></span>${src ? `<img src="${src}" alt="" loading="lazy">` : ''}${icon('arrowright')}</a>`;
}
// 線條動畫：捲到看得見才開始，離開畫面再回來會重播；資料讀到重畫時接著原本的進度
let artT0 = 0, artIO = null;
function playArt() {
  const el = $('.lart'); if (!el) return;
  if (!('IntersectionObserver' in window)) { el.classList.add('go'); return; }
  if (artT0) { el.classList.add('go'); for (const a of el.getAnimations({ subtree: true })) a.currentTime = performance.now() - artT0; }
  if (artIO) artIO.disconnect();
  artIO = new IntersectionObserver(es => { const on = es[es.length - 1].isIntersecting; if (on === !!artT0) return; artT0 = on ? performance.now() : 0; el.classList.toggle('go', on); }, { threshold: 0.15 });
  artIO.observe($('.lart0'));
}
function homeLine(ed, dates, hb, tl, list) {
  const btn = x => { const inner = `<span><b>${esc(x.t)}${x.badge ? `<em>${esc(x.badge)}</em>` : ''}</b>${x.s ? `<small>${esc(x.s)}</small>` : ''}</span>`; return x.h ? `<a class="lbtn" href="${x.h}">${inner}${icon('arrowright')}</a>` : `<span class="lbtn off" aria-disabled="true">${inner}</span>`; };
  shell(`<section class="lhero" style="background-image:url('${base}site/hero.jpg')"><div class="lhin"><p class="led">${esc(ed)}${dates.length ? `<span>${dates.join(' - ')}</span>` : ''}</p>
      <h1>TIBHAR 交大盃<br>全國大專校院桌球錦標賽</h1><div class="lbtns">${hb ? btn(hb.reg) + btn(hb.sched) : ''}</div></div></section>
    ${tl ? `<section class="ltl"><div class="lwrap"><h2>重要時程</h2>${tl}</div></section>` : ''}
    <section class="lnews"><div class="lwrap"><div class="lcol"><h2>最新公告</h2>
      ${data.news === null ? '<p class="muted">讀取中。</p>' : list.length ? `<div class="lrows">${list.slice(0, 5).map(rowCard).join('')}</div><a class="lall" href="${base}news/">查看所有公告${icon('arrowright')}</a>` : '<p class="muted">目前沒有公告</p>'}</div></div>
      <div class="lart0">${LINE_ART}</div></section>`, null);
  playArt();
}
if (LINE && page === 'home') {
  // 頁首疊在照片上，往下捲就變成藍底
  const f = () => document.documentElement.classList.toggle('scr', scrollY > 30);
  addEventListener('scroll', f, { passive: true }); f();
}
function home() {
  const ready = data.reg !== null, sg = ready ? stageOf(ctxOf()) : null, hb = ready ? heroButtons(ctxOf()) : null;
  const ed = sg && sg.n !== 7 ? sg.ed : data.meta.edition || edName(CUR_ED);
  const dates = (sg && sg.n !== 7 ? sg.dates : data.meta.dates || []).filter(Boolean).map(fmtD);
  const list = newsList();
  if (LINE) return homeLine(ed, dates, hb, ready ? timelineHtml(ctxOf()) : '', list);
  shell(`<section class="shero" style="background-image:linear-gradient(180deg,rgba(15,40,90,.35),rgba(15,40,90,.85)),url('${base}site/hero.jpg')">
      <div class="shin"><p class="sed">${esc(ed)}${dates.length ? `　${dates.join(' - ')}` : ''}</p>
      <h1>TIBHAR 交大盃<br>全國大專校院桌球錦標賽</h1>
      <div class="sbigs">${hb ? bigBtn(hb.reg) + bigBtn(hb.sched) : ''}</div></div></section>
    ${ready ? (t => (t ? `<section class="ssec"><div class="shead"><h2>重要時程</h2></div>${t}</section>` : ''))(timelineHtml(ctxOf())) : ''}
    <section class="ssec"><div class="shead"><h2>最新公告</h2></div>
      ${data.news === null ? '<p class="muted">讀取中。</p>' : list.length ? `<div class="ngrid">${list.slice(0, 6).map(card).join('')}</div>` : '<div class="sempty">目前沒有公告</div>'}
      ${list.length > 0 ? `<a class="sall" href="${base}news/">查看所有公告${icon('arrowright')}</a>` : ''}</section>`, null);
}

// ---------------- 公告 ----------------
const resCtx = () => ({ img: data.img, results: ed => resultsHtml(data.hist, ed, base, { thumbs: data.award[histKey(ed)] }) });
function news() {
  const id = new URLSearchParams(location.search).get('id');
  const qc = new URLSearchParams(location.search).get('c'), cat = qc ? catOf(qc) : '';
  if (id) {
    const x = (data.news || {})[id];
    if (data.news === null) return shell('<section class="ssec"><p class="muted">讀取中。</p></section>');
    if (!x || x.draft) return shell(`<section class="ssec"><p>找不到這則公告。</p><a class="sback" href="${base}news/">${icon('chevleft')}回公告</a></section>`);
    const bd = splitBody(x.b);
    document.title = `${bd.ed}${x.t} | 交大盃全國大專校院桌球錦標賽`;
    const desc = document.querySelector('meta[name=description]'); if (desc) desc.setAttribute('content', plain(x.b, 120));
    loadFor(x.b);
    return shell(`<article class="ssec narticle"><nav class="crumb"><a href="${base}">首頁</a>　/　<a href="${base}news/">公告</a></nav>
      <div class="nmeta"><span class="ncat">${esc(catOf(x.c))}</span>${fmtD(x.d)}</div><h1>${ttl(x)}</h1>
      <div class="nbody">${mdHtml(bd.text, resCtx())}</div>${bd.files.length ? `<div class="nfiles"><h2>附件</h2>${bd.files.map(f => `<button data-nfile="${esc(f.k)}" data-name="${esc(f.n)}">${icon('download')}<span>${esc(f.n)}</span><small>${fileSize(f.z)}</small></button>`).join('')}</div>` : ''}<a class="sback" href="${base}news/">${icon('chevleft')}回公告</a></article>`);
  }
  const list = newsList().filter(x => !cat || catOf(x.c) === cat);
  shell(`<section class="ssec">
    <div class="pills scats"><a class="${cat ? '' : 'on'}" href="${base}news/">全部</a>${catList(newsList()).map(c => `<a class="${c === cat ? 'on' : ''}" href="${base}news/?c=${encodeURIComponent(c)}">${esc(c)}</a>`).join('')}</div>
    ${data.news === null ? '<p class="muted">讀取中。</p>' : list.length ? `<div class="nlist">${list.map(card).join('')}</div>` : '<div class="sempty">目前沒有公告</div>'}</section>`);
}
/** 單篇公告：只載入用到的圖片與頒獎照片，載完再畫一次 */
let loadedFor = null;
function loadFor(b) {
  if (loadedFor === b) return; loadedFor = b;
  const imgs = [...String(b).matchAll(/\{\{img:([^}]+)\}\}/g)].map(x => x[1]).filter(k => !(k in data.img));
  const eds = [...String(b).matchAll(/\{\{results:([^}]+)\}\}/g)].map(x => x[1]).filter(e => !(histKey(e) in data.award));
  if (!imgs.length && !eds.length) return;
  Promise.all([...imgs.map(k => get(`newsimg/${k}`).then(v => { data.img[k] = v || ''; })), ...eds.map(e => get(awardPath('thumb', e)).then(v => { data.award[histKey(e)] = v || {}; }))]).then(draw);
}

// ---------------- 歷屆 ----------------
// records/：全部歷屆一頁看完，可搜尋；records/?ed=12：第十二屆以前某一屆的成績（第十三屆起是那一屆的賽程頁）
let q = '';
const recEd = Number(new URLSearchParams(location.search).get('ed')) || 0;
function records() {
  if (recEd) {
    const y = data.hist.find(h => edNum(h.edition) === recEd);
    if (recEd >= 13) { location.replace(edUrl(recEd)); return; }
    return shell(`<section class="ssec">${data.news === null ? '<p class="muted">讀取中。</p>' : y ? `<div class="srec" data-ed="${esc(y.edition)}">${resultsHtml(data.hist, y.edition, base, { thumbs: data.award[histKey(y.edition)], link: false })}</div>` : '<div class="sempty">找不到這一屆的成績</div>'}
      <a class="sback" href="${base}records/">${icon('chevleft')}全部歷屆</a></section>`, { title: y ? `${y.edition}成績` : '歷屆成績', sub: y ? String(y.year) : '' });
  }
  if (!$('#rq')) {
    shell(`<section class="ssec"><label class="sbox">${icon('search')}<input id="rq" class="search" type="search" placeholder="學校或姓名"></label><div id="recs"></div></section>`);
    $('#rq').addEventListener('input', ev => { q = ev.target.value.trim(); drawRecs(); });
  } else shell();
  drawRecs();
}
function drawRecs() {
  const host = $('#recs'); if (!host) { watchRecs(); return; }
  if (data.news === null) { host.innerHTML = '<p class="muted">讀取中。</p>'; return; }
  const hit = y => !q || Object.values(y.p).some(r => r.some(([, v]) => v.includes(q)));
  const list = data.hist.filter(hit);
  host.innerHTML = list.length ? list.map(y => {
    const n = edNum(y.edition);
    return `<section class="srec" id="e${n}" data-ed="${esc(y.edition)}"><div class="srh"><h3><span>${y.year}</span>${esc(y.edition)}</h3><span class="spacer"></span>
      ${n >= 13 ? `<a class="sbtn2" href="${schedUrl(n)}${schedUrl(n).includes('?') ? '&' : '?'}tab=sched">賽程紀錄</a>` : ''}</div>
      ${resultsHtml(data.hist, y.edition, base, { thumbs: data.award[histKey(y.edition)], mark: q, only: !!q, link: false })}</section>`;
  }).join('') : '<div class="sempty">查無相關紀錄</div>';
  watchRecs();
}
// 捲到哪一屆才載入那一屆的頒獎縮圖
let io = null;
function watchRecs() {
  if (!('IntersectionObserver' in window)) return;
  if (!io) io = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return; io.unobserve(e.target);
    const ed = e.target.dataset.ed, k = histKey(ed); if (k in data.award) return;
    data.award[k] = {};
    get(awardPath('thumb', ed)).then(v => { if (v && Object.keys(v).length) { data.award[k] = v; drawRecs(); } });
  }), { rootMargin: '300px' });
  document.querySelectorAll('.srec').forEach(el => { if (!(histKey(el.dataset.ed) in data.award)) io.observe(el); });
}

// ---------------- 常見問題（報名系統的 Q&A） ----------------
let fq = '';
function faq() {
  if (!$('#fq')) {
    shell(`<section class="ssec"><label class="sbox">${icon('search')}<input id="fq" class="search" type="search" placeholder="搜尋問題"></label><div id="faqs"></div></section>`);
    $('#fq').addEventListener('input', ev => { fq = ev.target.value.trim(); drawFaq(); });
  } else shell();
  drawFaq();
}
function drawFaq() {
  const host = $('#faqs'); if (!host) return;
  if (data.reg === null) { host.innerHTML = '<p class="muted">讀取中。</p>'; return; }
  const s = data.reg, list = (s.qa || []).filter(x => !fq || x.q.includes(fq) || x.a.includes(fq));
  host.innerHTML = (list.length ? `<div class="sfaq">${list.map(x => `<details><summary>${esc(x.q)}${icon('chevdown')}</summary><div>${esc(x.a).replace(/\n/g, '<br>')}</div></details>`).join('')}</div>` : '<div class="sempty">查無相關問題</div>')
    + `<p class="small muted sfaqm">其他問題歡迎來信 <a href="${GMAIL}" target="_blank" rel="noopener">${MAIL}</a>，或私訊<a href="${FB_URL}" target="_blank" rel="noopener">臉書粉絲專頁</a>。</p>`;
}

// ---------------- 交通與住宿 ----------------
/** 往年選手住宿（管理首頁新增，存在 site/stay）：以名稱和地址為主，點了開 Google 地圖；每段心得一個對話框 */
function stayHtml() {
  const list = Object.values(data.stay || {}).filter(x => x && x.n).sort((a, b) => (a.ts || 0) - (b.ts || 0));
  if (!list.length) return '';
  return `<div class="ssub"><h3>往年選手住宿</h3></div><div class="sstay">${list.map(x => `<div class="stc">
    <div class="stn"><b>${esc(x.n)}</b>${x.u ? `<a class="stm" href="${esc(x.u)}" target="_blank" rel="noopener" aria-label="${esc(x.n)} Google 地圖" title="Google 地圖">${icon('map')}</a>` : ''}</div>
    ${x.a ? `<p class="saddr">${icon('pin')}${esc(x.a)}</p>` : ''}${stayNotes(x).map(o => `${o.c ? `<p class="stcm">${esc(o.c)}</p>` : ''}${o.r ? `<p class="stby">${esc(o.r)}</p>` : ''}`).join('')}</div>`).join('')}</div>`;
}
function info() {
  const x = data.info || INFO_DEFAULT;
  if (data.info === null) return shell('<section class="ssec"><p class="muted">讀取中。</p></section>');
  shell(`<section class="ssec"><div class="ssub first"><h3>交通</h3></div>
    <div class="sinfo"><iframe class="smap" title="地圖" loading="lazy" referrerpolicy="no-referrer-when-downgrade" src="https://www.google.com/maps?q=${encodeURIComponent(x.map || x.addr || '')}&output=embed"></iframe>
      <div class="sinfot"><h3>${esc(x.name || '')}</h3><p class="saddr">${icon('pin')}${esc(x.addr || '')}</p>
        <a class="sbtn2" href="${esc(x.url || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(x.map || x.addr || '')}`)}" target="_blank" rel="noopener">${icon('map')}Google 地圖</a>
        <div class="nbody">${mdHtml(x.b || '', {})}</div></div></div>${stayHtml()}</section>`);
}

// ---------------- 公告附件：點了才讀檔案，存成原本的檔名 ----------------
document.addEventListener('click', async ev => {
  const b = ev.target.closest('[data-nfile]'); if (!b || b.disabled) return;
  b.disabled = true;
  const v = await get(`newsfile/${b.dataset.nfile}`);
  b.disabled = false;
  if (!v) { b.querySelector('small').textContent = '下載失敗，請再試一次'; return; }
  const bin = atob(v.slice(v.indexOf(',') + 1)), u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  const a = document.createElement('a'), url = URL.createObjectURL(new Blob([u8], { type: 'application/octet-stream' }));
  a.href = url; a.download = b.dataset.name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
});

// ---------------- 頒獎照片放大、手機選單 ----------------
document.addEventListener('click', async ev => {
  const b = ev.target.closest('[data-full]');
  if (b) {
    const [ed, evn] = b.dataset.full.split('|');
    let h = document.getElementById('slight'); if (!h) { h = document.createElement('div'); h.id = 'slight'; document.body.append(h); }
    h.innerHTML = `<div class="slbg" data-slx><img src="${b.querySelector('img').src}" alt=""><button class="slx" data-slx aria-label="關閉">${icon('close')}</button></div>`;
    const full = await get(awardPath('img', ed, evn));
    const im = h.querySelector('img'); if (full && im) im.src = full;
    return;
  }
  if (ev.target.closest('[data-slx]') && !ev.target.closest('img')) document.getElementById('slight').innerHTML = '';
});
document.addEventListener('keydown', ev => { if (ev.key === 'Escape') { const h = document.getElementById('slight'); if (h) h.innerHTML = ''; } });

// ---------------- 失物招領：大會在 lost/admin.html 拍照上傳 ----------------
let lostData;
function lost() {
  if (lostData === undefined) { lostData = null; get('lost').then(v => { lostData = v || {}; draw(); }); }
  const l = lostData ? lostItems(lostData) : [];
  shell(`<section class="ssec">${lostNoteHtml(lostData)}${lostData === null ? '<p class="muted">讀取中。</p>' : l.length ? `<div class="lgrid">${l.map(x => lostCard(x)).join('')}</div>` : '<div class="sempty">目前沒有失物</div>'}</section>`);
}

const draw = () => ({ news, records, faq, info, lost }[page] || home)();
draw();
const need = {
  news: !['faq', 'info', 'lost'].includes(page), thumb: page === 'home' || page === 'news', meta: page === 'home',
  reg: page === 'home' || page === 'faq', info: page === 'info',
};
Promise.all([need.news ? get('news') : null, null, get('history'), need.meta ? get(`${ROOT}/pub/meta`) : null,
  need.reg ? get(`reg/${REG_ROOT}/settings`) : null, page === 'home' ? get(`site/show/${REG_ROOT}`) : null, need.info ? get('site/info') : null, need.info ? get('site/stay') : null]).then(([n, th, h, meta, reg, show, inf, stay]) => {
  data.stay = stay || {};
  data.news = n || {}; data.hist = mergeHistory(h); setHist(data.hist);
  data.meta = parse(meta); data.reg = { ...defaultSettings(), ...parse(reg) }; data.show = show || {}; data.info = inf || INFO_DEFAULT;
  draw();
});
