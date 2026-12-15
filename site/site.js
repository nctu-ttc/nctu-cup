// 交大盃官方網站（公開）：首頁、最新消息、歷屆成績、常見問題、交通資訊。資料用 REST 讀，不開即時連線。
// 最新消息在 news（內文圖片 newsimg、列表縮圖 newsthumb）；名次在 history，頒獎照片在 awardthumb／awardimg；
// 首頁的本屆進度看大會台的比賽設定、報名管理的日期與報名期程，以及管理首頁按的公開（site/show）；
// 常見問題讀報名系統的 Q&A；交通資訊在 site/info、往年選手住宿在 site/stay（管理首頁編輯）。
import { FIREBASE, ROOT, CUR_ED, REG_ROOT, ARCHIVED } from '../live/js/config.js';
import { icon } from '../live/js/ui.js';
import { mergeHistory, histKey } from '../live/js/history.js';
import { toCn } from '../js/util.js';
import { defaultSettings } from '../reg/js/model.js';
import { mdHtml, esc, plain, firstImg } from './md.js';
import '../live/js/feedback.js';
import { CATS, FB_URL, FB_ICON, resultsHtml, edNum, awardPath, INFO_DEFAULT, stageOf, stayNotes } from './site-data.js';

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
/** 某屆的成績公告消息 */
const resultNews = ed => newsList().find(x => String(x.b || '').includes(`{{results:${ed}}}`));

// ---------------- 頁首、頁尾 ----------------
/** 頁首分頁：滑鼠移上去展開子選單；手機用選單按鈕 */
function navItems() {
  const eds = data.hist.slice(0, 4).map(y => [y.edition, `records/#e${edNum(y.edition)}`]);
  return [
    { t: '最新消息', h: 'news/', on: page === 'news' },
    { t: '報名', h: 'reg/', on: page === 'faq', sub: [['報名', 'reg/'], ['常見問題', 'faq/']] },
    { t: '賽程', h: 'live/', sub: [[`${edName(CUR_ED)}賽程`, 'live/'], ...ARCHIVED.filter(n => n !== CUR_ED).sort((a, b) => b - a).map(n => [`${edName(n)}賽程紀錄`, `live/?ed=${n}`])] },
    { t: '歷屆成績', h: 'records/', on: page === 'records', sub: [...eds, ['全部歷屆', 'records/']] },
    { t: '交通與住宿', h: 'info/', on: page === 'info' },
  ];
}
function drawNav() {
  const nav = $('.snav'); if (!nav) return;
  nav.innerHTML = navItems().map(x => `<div class="sni ${x.sub ? 'dd' : ''}"><a href="${base}${x.h}" class="${x.on ? 'on' : ''}">${x.t}${x.sub ? icon('chevdown') : ''}</a>
    ${x.sub ? `<div class="sdd ${x.sub.length > 4 ? 'long' : ''}">${x.sub.map(([t, h]) => `<a href="${base}${h}">${esc(t)}</a>`).join('')}</div>` : ''}</div>`).join('')
    + `<a href="${FB_URL}" target="_blank" rel="noopener" class="sfb" aria-label="Facebook 粉絲專頁" title="Facebook 粉絲專頁">${FB_ICON}</a>`;
}
function shell(inner) {
  if (!$('.snav')) {
    $('#top').innerHTML = `<a class="sbrand" href="${base}"><img src="${base}live/img/logo.png" alt="" data-brand><span><b>交大盃</b><small>全國大專校院桌球錦標賽</small></span></a>
      <button class="smenu" data-smenu aria-label="選單" title="選單">${icon('menu')}</button><nav class="snav"></nav>`;
    $('#foot').innerHTML = `<div class="sfoot"><div><b>交大盃全國大專校院桌球錦標賽</b></div>
      <div class="sfl"><a href="${FB_URL}" target="_blank" rel="noopener">${FB_ICON}粉絲專頁</a><a href="${GMAIL}" target="_blank" rel="noopener">${icon('mail')}${MAIL}</a><button class="sfbk" data-fb>${icon('chat')}問題與建議回報</button><a href="${base}admin/" class="sadm">${icon('lock')}管理</a></div></div>`;
  }
  drawNav();
  if (inner !== undefined) $('#main').innerHTML = inner;
}

/** 列表縮圖一張一張讀（資料庫不開放整批下載），讀到再畫一次 */
function card(x) {
  const k = firstImg(x.b), src = k && data.thumb[k];
  if (k && !(k in data.thumb) && page !== 'records') { data.thumb[k] = ''; get(`newsthumb/${k}`).then(v => { if (v) { data.thumb[k] = v; draw(); } }); }
  return `<a class="ncard" href="${base}news/?id=${encodeURIComponent(x.id)}">${src ? `<img src="${src}" alt="" loading="lazy">` : ''}<div><div class="nmeta"><span class="ncat">${esc(x.c || '公告')}</span>${fmtD(x.d)}</div><h3>${esc(x.t)}</h3><p>${esc(plain(x.b, 70))}</p></div></a>`;
}

// ---------------- 首頁：本屆進度 ----------------
/** 本屆進度（規則在 site-data.js 的 stageOf） */
const stage = () => stageOf({ meta: data.meta, reg: data.reg, show: data.show, base, resultNews });

function home() {
  const sg = data.reg === null ? null : stage();
  const ed = sg ? sg.ed : data.meta.edition || edName(CUR_ED), dates = (sg ? sg.dates : data.meta.dates || []).filter(Boolean).map(fmtD);
  const list = newsList();
  shell(`<section class="shero" style="background-image:linear-gradient(180deg,rgba(15,40,90,.35),rgba(15,40,90,.82)),url('${base}site/hero.jpg')">
      <div class="shin"><p class="sed">${esc(ed)}${dates.length ? `　${dates.join(' - ')}` : ''}</p>
      <h1>TIBHAR 交大盃<br>全國大專校院桌球錦標賽</h1>
      <div class="sbtns"><a class="sbtn" href="${base}live/">${icon('bracket')}賽程</a><a class="sbtn" href="${base}reg/">${icon('edit')}報名</a><a class="sbtn" href="${FB_URL}" target="_blank" rel="noopener">${FB_ICON}粉絲專頁</a></div></div></section>
    ${sg && sg.n !== 7 ? `<section class="sstage"><div><span class="stag">${sg.tag}</span><h2>${esc(sg.h)}</h2>${sg.p ? `<p>${esc(sg.p)}</p>` : ''}</div>${sg.b.length ? `<div class="sbtns">${sg.b.map(([h, t, ic]) => `<a class="sbtn2" href="${h}">${icon(ic)}${t}</a>`).join('')}</div>` : ''}</section>` : ''}
    <section class="ssec"><div class="shead"><h2>最新消息</h2><a href="${base}news/">全部消息${icon('chevright')}</a></div>
      ${data.news === null ? '<p class="muted">讀取中。</p>' : list.length ? `<div class="ngrid">${list.slice(0, 6).map(card).join('')}</div>` : '<div class="sempty">目前沒有消息</div>'}</section>
    <section class="ssec slinks">${[['reg/', 'edit', '報名'], ['live/', 'bracket', '賽程'], ['records/', 'trophy', '歷屆成績'], ['info/', 'pin', '交通與住宿']].map(([h, ic, t]) => `<a href="${base}${h}"><span class="sli">${icon(ic)}</span><b>${t}</b>${icon('chevright')}</a>`).join('')}</section>`);
}

// ---------------- 最新消息 ----------------
const resCtx = () => ({ img: data.img, results: ed => resultsHtml(data.hist, ed, base, { thumbs: data.award[histKey(ed)] }) });
function news() {
  const id = new URLSearchParams(location.search).get('id');
  const cat = new URLSearchParams(location.search).get('c') || '';
  if (id) {
    const x = (data.news || {})[id];
    if (data.news === null) return shell('<section class="ssec"><p class="muted">讀取中。</p></section>');
    if (!x || x.draft) return shell(`<section class="ssec"><p>找不到這則消息。</p><a class="sback" href="${base}news/">${icon('chevleft')}回最新消息</a></section>`);
    document.title = `${x.t} | 交大盃全國大專校院桌球錦標賽`;
    const desc = document.querySelector('meta[name=description]'); if (desc) desc.setAttribute('content', plain(x.b, 120));
    loadFor(x.b);
    return shell(`<article class="ssec narticle"><nav class="crumb"><a href="${base}">首頁</a>　/　<a href="${base}news/">最新消息</a></nav>
      <div class="nmeta"><span class="ncat">${esc(x.c || '公告')}</span>${fmtD(x.d)}</div><h1>${esc(x.t)}</h1>
      <div class="nbody">${mdHtml(x.b, resCtx())}</div><a class="sback" href="${base}news/">${icon('chevleft')}回最新消息</a></article>`);
  }
  const list = newsList().filter(x => !cat || x.c === cat);
  shell(`<section class="ssec"><div class="shead"><h2>最新消息</h2></div>
    <div class="pills scats"><a class="${cat ? '' : 'on'}" href="${base}news/">全部</a>${CATS.map(c => `<a class="${c === cat ? 'on' : ''}" href="${base}news/?c=${encodeURIComponent(c)}">${c}</a>`).join('')}</div>
    ${data.news === null ? '<p class="muted">讀取中。</p>' : list.length ? `<div class="nlist">${list.map(card).join('')}</div>` : '<div class="sempty">目前沒有消息</div>'}</section>`);
}
/** 單篇消息：只載入用到的圖片與頒獎照片，載完再畫一次 */
let loadedFor = null;
function loadFor(b) {
  if (loadedFor === b) return; loadedFor = b;
  const imgs = [...String(b).matchAll(/\{\{img:([^}]+)\}\}/g)].map(x => x[1]).filter(k => !(k in data.img));
  const eds = [...String(b).matchAll(/\{\{results:([^}]+)\}\}/g)].map(x => x[1]).filter(e => !(histKey(e) in data.award));
  if (!imgs.length && !eds.length) return;
  Promise.all([...imgs.map(k => get(`newsimg/${k}`).then(v => { data.img[k] = v || ''; })), ...eds.map(e => get(awardPath('thumb', e)).then(v => { data.award[histKey(e)] = v || {}; }))]).then(draw);
}

// ---------------- 歷屆成績 ----------------
let q = '', jumped = false;
function records() {
  if (!$('#rq')) {
    shell(`<section class="ssec"><div class="shead"><h2>歷屆成績</h2></div>
      <label class="sbox">${icon('search')}<input id="rq" class="search" type="search" placeholder="學校或姓名"></label><div id="recs"></div></section>`);
    $('#rq').addEventListener('input', ev => { q = ev.target.value.trim(); drawRecs(); });
  } else shell();
  drawRecs();
}
function drawRecs() {
  const host = $('#recs'); if (!host) return;
  if (data.news === null) { host.innerHTML = '<p class="muted">讀取中。</p>'; return; }
  const hit = y => !q || Object.values(y.p).some(r => r.some(([, v]) => v.includes(q)));
  const list = data.hist.filter(hit);
  host.innerHTML = list.length ? list.map(y => {
    const n = edNum(y.edition);
    return `<section class="srec" id="e${n}" data-ed="${esc(y.edition)}"><div class="srh"><h3><span>${y.year}</span>${esc(y.edition)}</h3><span class="spacer"></span>
      ${n >= 13 ? `<a class="sbtn2" href="${schedUrl(n)}">完整賽程</a>` : ''}</div>
      ${resultsHtml(data.hist, y.edition, base, { thumbs: data.award[histKey(y.edition)], mark: q, only: !!q, link: false })}</section>`;
  }).join('') : '<div class="sempty">查無相關紀錄</div>';
  watchRecs();
  // 從頁首選單點某一屆進來：畫好後捲到那一屆
  if (!jumped && location.hash) { jumped = true; const el = document.getElementById(location.hash.slice(1)); if (el) el.scrollIntoView(); }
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
    shell(`<section class="ssec"><div class="shead"><h2>常見問題</h2></div>
      <label class="sbox">${icon('search')}<input id="fq" class="search" type="search" placeholder="搜尋問題"></label><div id="faqs"></div></section>`);
    $('#fq').addEventListener('input', ev => { fq = ev.target.value.trim(); drawFaq(); });
  } else shell();
  drawFaq();
}
function drawFaq() {
  const host = $('#faqs'); if (!host) return;
  if (data.reg === null) { host.innerHTML = '<p class="muted">讀取中。</p>'; return; }
  const s = data.reg, list = (s.qa || []).filter(x => !fq || x.q.includes(fq) || x.a.includes(fq));
  host.innerHTML = (list.length ? `<div class="sfaq">${list.map(x => `<details><summary>${esc(x.q)}${icon('chevdown')}</summary><div>${esc(x.a).replace(/\n/g, '<br>')}</div></details>`).join('')}</div>` : '<div class="sempty">查無相關問題</div>')
    + `<p class="small muted sfaqm">其他問題請來信 <a href="${GMAIL}" target="_blank" rel="noopener">${MAIL}</a>，或私訊<a href="${FB_URL}" target="_blank" rel="noopener">臉書粉絲專頁</a>。</p>`;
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
  shell(`<section class="ssec"><div class="shead"><h2>交通</h2></div>
    <div class="sinfo"><iframe class="smap" title="地圖" loading="lazy" referrerpolicy="no-referrer-when-downgrade" src="https://www.google.com/maps?q=${encodeURIComponent(x.map || x.addr || '')}&output=embed"></iframe>
      <div class="sinfot"><h3>${esc(x.name || '')}</h3><p class="saddr">${icon('pin')}${esc(x.addr || '')}</p>
        <a class="sbtn2" href="${esc(x.url || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(x.map || x.addr || '')}`)}" target="_blank" rel="noopener">${icon('map')}Google 地圖</a>
        <div class="nbody">${mdHtml(x.b || '', {})}</div></div></div>${stayHtml()}</section>`);
}

// ---------------- 頒獎照片放大、手機選單 ----------------
document.addEventListener('click', async ev => {
  if (ev.target.closest('[data-smenu]')) { $('#top').classList.toggle('open'); return; }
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

const draw = () => ({ news, records, faq, info }[page] || home)();
draw();
const need = {
  news: page !== 'faq' && page !== 'info', thumb: page === 'home' || page === 'news', meta: page === 'home',
  reg: page === 'home' || page === 'faq', info: page === 'info',
};
Promise.all([need.news ? get('news') : null, null, get('history'), need.meta ? get(`${ROOT}/pub/meta`) : null,
  need.reg ? get(`reg/${REG_ROOT}/settings`) : null, page === 'home' ? get(`site/show/${REG_ROOT}`) : null, need.info ? get('site/info') : null, need.info ? get('site/stay') : null]).then(([n, th, h, meta, reg, show, inf, stay]) => {
  data.stay = stay || {};
  data.news = n || {}; data.hist = mergeHistory(h);
  data.meta = parse(meta); data.reg = { ...defaultSettings(), ...parse(reg) }; data.show = show || {}; data.info = inf || INFO_DEFAULT;
  draw();
});
