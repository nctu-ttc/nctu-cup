// 交大盃官方網站（公開）：首頁與最新消息。資料用 REST 讀一次，不開即時連線。
// 最新消息在資料庫 news（管理首頁新增），內文圖片在 newsimg；成績從歷屆名次 history 帶出。
import { FIREBASE, ROOT, CUR_ED } from '../live/js/config.js';
import { icon } from '../live/js/ui.js';
import { mergeHistory } from '../live/js/history.js';
import { toCn } from '../js/util.js';
import { mountContact } from '../live/js/contact.js';
import { mdHtml, esc, plain, firstImg } from './md.js';
import { CATS, resultsHtml } from './site-data.js';

export const FB_URL = 'https://www.facebook.com/p/%E4%BA%A4%E5%A4%A7%E7%9B%83%E5%85%A8%E5%9C%8B%E5%A4%A7%E5%B0%88%E6%A0%A1%E9%99%A2%E6%A1%8C%E7%90%83%E9%8C%A6%E6%A8%99%E8%B3%BD-100054286609627/';
const MAIL = 'nctuttc@gmail.com';
const GMAIL = `https://mail.google.com/mail/?view=cm&fs=1&to=${MAIL}`;
const base = new URL('../', import.meta.url).href;
const page = document.documentElement.dataset.page || 'home';
const $ = s => document.querySelector(s);
const get = p => fetch(`${FIREBASE.databaseURL}/${p}.json`).then(r => (r.ok ? r.json() : null)).catch(() => null);
const FB_ICON = '<svg class="icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M9.2 14V8.6h1.8l.3-2.1H9.2V5.2c0-.6.2-1 1-1h1.1V2.3c-.2 0-.8-.1-1.6-.1-1.6 0-2.7 1-2.7 2.8v1.5H5.2v2.1H7V14" fill="currentColor" stroke="none"/></svg>';

const data = { news: null, img: {}, hist: [], meta: {} };
const fmtD = d => String(d || '').replace(/-/g, '.');

const ctx = () => ({ img: data.img, results: ed => resultsHtml(data.hist, ed, base) });
const newsList = () => Object.entries(data.news || {}).map(([id, x]) => ({ id, ...x })).filter(x => !x.draft).sort((a, b) => String(b.d).localeCompare(String(a.d)) || (b.ts || 0) - (a.ts || 0));

function shell(inner) {
  const nav = [['news/', '最新消息', page === 'news'], ['live/', '即時賽程'], ['reg/', '報名'], ['live/?tab=ann', '歷屆成績']];
  $('#top').innerHTML = `<a class="sbrand" href="${base}"><img src="${base}live/img/logo.png" alt="" data-brand><span><b>交大盃</b><small>全國大專校院桌球錦標賽</small></span></a>
    <nav class="snav">${nav.map(([p, t, on]) => `<a href="${base}${p}" class="${on ? 'on' : ''}">${t}</a>`).join('')}<a href="${FB_URL}" target="_blank" rel="noopener" class="sfb" aria-label="Facebook 粉絲專頁" title="Facebook 粉絲專頁">${FB_ICON}</a></nav>`;
  $('#main').innerHTML = inner;
  $('#foot').innerHTML = `<div class="sfoot"><div><b>交大盃全國大專校院桌球錦標賽</b></div>
    <div class="sfl"><a href="${FB_URL}" target="_blank" rel="noopener">${FB_ICON}粉絲專頁</a><a href="${GMAIL}" target="_blank" rel="noopener">${icon('mail')}${MAIL}</a><a href="${base}admin/" class="sadm">${icon('lock')}管理</a></div></div>`;
}

function card(x) {
  const k = firstImg(x.b), src = k && data.img[k];
  return `<a class="ncard" href="${base}news/?id=${encodeURIComponent(x.id)}">${src ? `<img src="${src}" alt="" loading="lazy">` : ''}<div><div class="nmeta"><span class="ncat">${esc(x.c || '公告')}</span>${fmtD(x.d)}</div><h3>${esc(x.t)}</h3><p>${esc(plain(x.b, 70))}</p></div></a>`;
}

function home() {
  const m = data.meta, dates = (m.dates || []).filter(Boolean).map(fmtD);
  const list = newsList();
  shell(`<section class="shero" style="background-image:linear-gradient(180deg,rgba(15,40,90,.35),rgba(15,40,90,.82)),url('${base}site/hero.jpg')">
      <div class="shin"><p class="sed">${esc(m.edition || `第${toCn(CUR_ED)}屆`)}${dates.length ? `　${dates.join(' - ')}` : ''}</p>
      <h1>TIBHAR 交大盃<br>全國大專校院桌球錦標賽</h1>
      <div class="sbtns"><a class="sbtn y" href="${base}live/">${icon('bracket')}即時賽程</a><a class="sbtn" href="${base}reg/">${icon('edit')}報名</a><a class="sbtn" href="${FB_URL}" target="_blank" rel="noopener">${FB_ICON}粉絲專頁</a></div></div></section>
    <section class="ssec"><div class="shead"><h2>最新消息</h2><a href="${base}news/">全部消息${icon('chevright')}</a></div>
      ${data.news === null ? '<p class="muted">讀取中。</p>' : list.length ? `<div class="ngrid">${list.slice(0, 6).map(card).join('')}</div>` : '<div class="sempty">目前沒有消息</div>'}</section>
    <section class="ssec slinks"><a href="${base}live/">${icon('bracket')}<b>即時賽程</b><span>比賽當天的賽程、桌況與成績</span></a>
      <a href="${base}live/?tab=ann">${icon('trophy')}<b>歷屆成績</b><span>第一屆到現在的各項目名次</span></a>
      <a href="${base}reg/">${icon('edit')}<b>線上報名</b><span>報名期間以 Google 帳號報名、回報匯款</span></a>
      <a href="${FB_URL}" target="_blank" rel="noopener">${FB_ICON}<b>粉絲專頁</b><span>活動公告與照片</span></a></section>`);
}

function news() {
  const id = new URLSearchParams(location.search).get('id');
  const cat = new URLSearchParams(location.search).get('c') || '';
  if (id) {
    const x = (data.news || {})[id];
    if (data.news === null) return shell('<section class="ssec"><p class="muted">讀取中。</p></section>');
    if (!x || x.draft) return shell(`<section class="ssec"><p>找不到這則消息。</p><a class="sback" href="${base}news/">${icon('chevleft')}回最新消息</a></section>`);
    document.title = `${x.t} | 交大盃全國大專校院桌球錦標賽`;
    const desc = document.querySelector('meta[name=description]'); if (desc) desc.setAttribute('content', plain(x.b, 120));
    return shell(`<article class="ssec narticle"><nav class="crumb"><a href="${base}">首頁</a>　/　<a href="${base}news/">最新消息</a></nav>
      <div class="nmeta"><span class="ncat">${esc(x.c || '公告')}</span>${fmtD(x.d)}</div><h1>${esc(x.t)}</h1>
      <div class="nbody">${mdHtml(x.b, ctx())}</div><a class="sback" href="${base}news/">${icon('chevleft')}回最新消息</a></article>`);
  }
  const list = newsList().filter(x => !cat || x.c === cat);
  shell(`<section class="ssec"><div class="shead"><h2>最新消息</h2></div>
    <div class="pills scats"><a class="${cat ? '' : 'on'}" href="${base}news/">全部</a>${CATS.map(c => `<a class="${c === cat ? 'on' : ''}" href="${base}news/?c=${encodeURIComponent(c)}">${c}</a>`).join('')}</div>
    ${data.news === null ? '<p class="muted">讀取中。</p>' : list.length ? `<div class="nlist">${list.map(card).join('')}</div>` : '<div class="sempty">目前沒有消息</div>'}</section>`);
}

const draw = () => (page === 'news' ? news() : home());
draw(); mountContact();
Promise.all([get('news'), get('newsimg'), get('history'), get(`${ROOT}/pub/meta`)]).then(([n, im, h, meta]) => {
  data.news = n || {}; data.img = im || {}; data.hist = mergeHistory(h);
  try { data.meta = typeof meta === 'string' ? JSON.parse(meta) : meta || {}; } catch (e) { data.meta = {}; }
  draw();
});
