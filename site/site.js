// 交大盃官方網站（公開）：首頁、最新消息、歷屆紀錄。資料用 REST 讀，不開即時連線。
// 最新消息在資料庫 news（管理首頁新增），內文圖片在 newsimg、列表縮圖在 newsthumb；
// 名次在 history，頒獎照片在 awardthumb（縮圖）與 awardimg（原圖）；首頁的本屆進度看比賽設定與報名期程。
import { FIREBASE, ROOT, CUR_ED, REG_ROOT, ARCHIVED } from '../live/js/config.js';
import { icon } from '../live/js/ui.js';
import { mergeHistory, histKey } from '../live/js/history.js';
import { toCn } from '../js/util.js';
import { mountContact } from '../live/js/contact.js';
import { mdHtml, esc, plain, firstImg } from './md.js';
import { CATS, FB_URL, FB_ICON, resultsHtml, edNum, awardPath } from './site-data.js';

const MAIL = 'nctuttc@gmail.com';
const GMAIL = `https://mail.google.com/mail/?view=cm&fs=1&to=${MAIL}`;
const base = new URL('../', import.meta.url).href;
const page = document.documentElement.dataset.page || 'home';
const $ = s => document.querySelector(s);
const get = p => fetch(`${FIREBASE.databaseURL}/${encodeURI(p)}.json`).then(r => (r.ok ? r.json() : null)).catch(() => null);
const parse = v => { try { return typeof v === 'string' ? JSON.parse(v) : v || {}; } catch (e) { return {}; } };

const data = { news: null, thumb: {}, img: {}, hist: [], meta: {}, reg: {}, award: {} };
const fmtD = d => String(d || '').replace(/-/g, '.');
const md = s => { const t = new Date(/T/.test(s) ? s : `${s}T00:00`); return Number.isNaN(t.getTime()) ? '' : `${t.getMonth() + 1}/${t.getDate()}`; };
const mdt = s => (/T/.test(s || '') ? `${md(s)} ${s.slice(11, 16)}` : md(s));
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const schedUrl = n => (n && n !== CUR_ED && ARCHIVED.includes(n) ? `${base}live/?ed=${n}` : `${base}live/`);

const newsList = () => Object.entries(data.news || {}).map(([id, x]) => ({ id, ...x })).filter(x => !x.draft).sort((a, b) => String(b.d).localeCompare(String(a.d)) || (b.ts || 0) - (a.ts || 0));
/** 某屆的成績公告消息 */
const resultNews = ed => newsList().find(x => String(x.b || '').includes(`{{results:${ed}}}`));

function shell(inner) {
  const nav = [['news/', '最新消息', 'news'], ['reg/', '報名'], ['live/', '賽程'], ['records/', '歷屆紀錄', 'records']];
  $('#top').innerHTML = `<a class="sbrand" href="${base}"><img src="${base}live/img/logo.png" alt="" data-brand><span><b>交大盃</b><small>全國大專校院桌球錦標賽</small></span></a>
    <nav class="snav">${nav.map(([p, t, k]) => `<a href="${base}${p}" class="${k && k === page ? 'on' : ''}">${t}</a>`).join('')}<a href="${FB_URL}" target="_blank" rel="noopener" class="sfb" aria-label="Facebook 粉絲專頁" title="Facebook 粉絲專頁">${FB_ICON}</a></nav>`;
  $('#main').innerHTML = inner;
  $('#foot').innerHTML = `<div class="sfoot"><div><b>交大盃全國大專校院桌球錦標賽</b></div>
    <div class="sfl"><a href="${FB_URL}" target="_blank" rel="noopener">${FB_ICON}粉絲專頁</a><a href="${GMAIL}" target="_blank" rel="noopener">${icon('mail')}${MAIL}</a><a href="${base}admin/" class="sadm">${icon('lock')}管理</a></div></div>`;
}

function card(x) {
  const k = firstImg(x.b), src = k && data.thumb[k];
  return `<a class="ncard" href="${base}news/?id=${encodeURIComponent(x.id)}">${src ? `<img src="${src}" alt="" loading="lazy">` : ''}<div><div class="nmeta"><span class="ncat">${esc(x.c || '公告')}</span>${fmtD(x.d)}</div><h3>${esc(x.t)}</h3><p>${esc(plain(x.b, 70))}</p></div></a>`;
}

/**
 * 本屆進行到哪：比賽當天 > 報名中 > 賽前（賽程公布或籤表準備中）> 下一屆即將報名 > 已結束。
 * 比賽日期、是否公開賽程看大會台的設定；報名期程看報名管理的設定。
 */
function stage() {
  const m = data.meta, r = data.reg, tl = r.timeline || {}, now = Date.now(), t = today();
  const ed = m.edition || `第${toCn(CUR_ED)}屆`, regEd = r.edition || '';
  const dates = (m.dates || []).filter(Boolean), when = dates.map(md).join('、');
  const btn = (href, text, ic, y) => `<a class="sbtn2 ${y ? 'y' : ''}" href="${href}">${icon(ic)}${text}</a>`;
  const at = s => (s ? new Date(/T/.test(s) ? s : `${s}T00:00`).getTime() : NaN);
  if (dates.includes(t)) return { tag: '進行中', h: `${ed}比賽進行中`, p: '比分與桌況即時更新', b: btn(`${base}live/`, '賽程', 'bracket', 1) };
  if (at(tl.open) <= now && now < at(tl.close)) return { tag: '報名中', h: `${regEd}開放報名`, p: `報名截止 ${mdt(tl.close)}`, b: btn(`${base}reg/`, '報名', 'edit', 1) };
  if (dates.length && t < dates[0]) {
    return m.open ? { tag: '賽程公布', h: `${ed}賽程已公布`, p: `比賽日期 ${when}`, b: btn(`${base}live/`, '賽程', 'bracket', 1) }
      : { tag: '籤表準備中', h: `${ed}籤表準備中`, p: tl.publish ? `預計 ${md(tl.publish)} 公布賽程，比賽日期 ${when}` : `比賽日期 ${when}`, b: '' };
  }
  if (at(tl.open) > now) return { tag: '即將報名', h: `${regEd}報名 ${mdt(tl.open)} 開始`, p: tl.close ? `報名截止 ${mdt(tl.close)}` : '', b: btn(`${base}reg/`, '報名說明', 'edit') };
  if (dates.length && t > dates[dates.length - 1]) {
    const rn = resultNews(ed);
    return { tag: '已結束', h: `${ed}圓滿結束`, p: '感謝所有參賽者、裁判與工作人員', b: btn(rn ? `${base}news/?id=${encodeURIComponent(rn.id)}` : `${base}live/?tab=ann`, '成績公告', 'trophy', 1) + btn(schedUrl(edNum(ed)), '賽程紀錄', 'bracket') };
  }
  return null;
}

function home() {
  const m = data.meta, dates = (m.dates || []).filter(Boolean).map(fmtD);
  const list = newsList(), sg = data.news === null ? null : stage();
  shell(`<section class="shero" style="background-image:linear-gradient(180deg,rgba(15,40,90,.35),rgba(15,40,90,.82)),url('${base}site/hero.jpg')">
      <div class="shin"><p class="sed">${esc(m.edition || `第${toCn(CUR_ED)}屆`)}${dates.length ? `　${dates.join(' - ')}` : ''}</p>
      <h1>TIBHAR 交大盃<br>全國大專校院桌球錦標賽</h1>
      <div class="sbtns"><a class="sbtn y" href="${base}live/">${icon('bracket')}賽程</a><a class="sbtn" href="${base}reg/">${icon('edit')}報名</a><a class="sbtn" href="${FB_URL}" target="_blank" rel="noopener">${FB_ICON}粉絲專頁</a></div></div></section>
    ${sg ? `<section class="sstage"><div><span class="stag">${sg.tag}</span><h2>${esc(sg.h)}</h2>${sg.p ? `<p>${esc(sg.p)}</p>` : ''}</div>${sg.b ? `<div class="sbtns">${sg.b}</div>` : ''}</section>` : ''}
    <section class="ssec"><div class="shead"><h2>最新消息</h2><a href="${base}news/">全部消息${icon('chevright')}</a></div>
      ${data.news === null ? '<p class="muted">讀取中。</p>' : list.length ? `<div class="ngrid">${list.slice(0, 6).map(card).join('')}</div>` : '<div class="sempty">目前沒有消息</div>'}</section>
    <section class="ssec slinks"><a href="${base}reg/">${icon('edit')}<b>報名</b><span>報名期間以 Google 帳號報名、回報匯款</span></a>
      <a href="${base}live/">${icon('bracket')}<b>賽程</b><span>籤表、時間表、秩序冊，比賽當天即時比分</span></a>
      <a href="${base}records/">${icon('trophy')}<b>歷屆紀錄</b><span>第一屆到現在的名次與頒獎照片</span></a>
      <a href="${FB_URL}" target="_blank" rel="noopener">${FB_ICON}<b>粉絲專頁</b><span>活動公告與照片</span></a></section>`);
}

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

// ---------------- 歷屆紀錄 ----------------
let q = '';
function records() {
  if (!$('#rq')) {
    shell(`<section class="ssec"><div class="shead"><h2>歷屆紀錄</h2></div>
      <label class="sbox">${icon('search')}<input id="rq" class="search" type="search" placeholder="學校或姓名"></label><div id="recs"></div></section>`);
    $('#rq').addEventListener('input', ev => { q = ev.target.value.trim(); drawRecs(); });
  }
  drawRecs();
}
function drawRecs() {
  const host = $('#recs'); if (!host) return;
  if (data.news === null) { host.innerHTML = '<p class="muted">讀取中。</p>'; return; }
  const hit = y => !q || Object.values(y.p).some(r => r.some(([, v]) => v.includes(q)));
  const list = data.hist.filter(hit);
  host.innerHTML = list.length ? list.map(y => {
    const n = edNum(y.edition), rn = resultNews(y.edition);
    return `<section class="srec" data-ed="${esc(y.edition)}"><div class="srh"><h3><span>${y.year}</span>${esc(y.edition)}</h3><span class="spacer"></span>
      ${rn ? `<a class="sbtn2" href="${base}news/?id=${encodeURIComponent(rn.id)}">${icon('trophy')}成績公告</a>` : ''}${n >= 13 ? `<a class="sbtn2" href="${schedUrl(n)}">${icon('bracket')}完整賽程</a>` : ''}</div>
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

// ---------------- 頒獎照片放大 ----------------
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

const draw = () => (page === 'news' ? news() : page === 'records' ? records() : home());
draw(); mountContact();
Promise.all([get('news'), page === 'records' ? null : get('newsthumb'), get('history'), get(`${ROOT}/pub/meta`), page === 'home' ? get(`reg/${REG_ROOT}/settings`) : null]).then(([n, th, h, meta, reg]) => {
  data.news = n || {}; data.thumb = th || {}; data.hist = mergeHistory(h);
  data.meta = parse(meta); data.reg = parse(reg);
  draw();
});
