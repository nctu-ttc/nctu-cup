// 官網、報名、賽程、線上點單共用的頁首、頁名橫幅與頁尾。
// 頁首：公告｜報名▾｜賽程▾｜歷屆▾｜交通與住宿｜其他▾｜使用者頭像（Google 登入，和報名系統共用同一個登入）。
// 手機版收成選單按鈕。工作人員頁面（大會台、裁判、簽到處、報名管理）不用這個檔。
import { FIREBASE, CUR_ED, ARCHIVED } from '../live/js/config.js';
import { icon, esc } from '../live/js/ui.js';
import { mergeHistory } from '../live/js/history.js';
import { toCn } from '../js/util.js';
import { FB_URL, FB_ICON, edNum } from './site-data.js';
import '../live/js/feedback.js';

const base = new URL('../', import.meta.url).href;
const MAIL = 'nctuttc@gmail.com';
const GMAIL = `https://mail.google.com/mail/?view=cm&fs=1&to=${MAIL}`;
const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
const OFFLINE = /[?&](demo|local)\b/.test(location.search) || !FIREBASE;
const edName = n => `第${toCn(n)}屆`;
const $ = s => document.querySelector(s);

let opt = { page: '', banner: null };
let hist = mergeHistory(null);
const who = { ready: OFFLINE, user: null, signIn: null, signOut: null };
let menuOpen = false;
let subOpen = ''; // 手機選單展開中的項目
const PHONE = matchMedia('(max-width: 860px)');

/** 某一屆的頁面：第十三屆起是那一屆的賽程（成績公告分頁），之前只有成績 */
export function edUrl(n) {
  if (n >= 13) return n === CUR_ED || !ARCHIVED.includes(n) ? `${base}live/?tab=ann` : `${base}live/?ed=${n}`;
  return `${base}records/?ed=${n}`;
}

function navItems() {
  const p = opt.page, eds = hist.slice(0, 4).map(y => [y.edition, edUrl(edNum(y.edition))]);
  return [
    { t: '公告', h: `${base}news/`, on: p === 'news' },
    { t: '報名', h: `${base}reg/#reg`, on: p === 'reg', sub: [['我要報名', `${base}reg/#reg`], ['報名紀錄', `${base}reg/#rec`], ['賽務資訊', `${base}reg/#info`]] },
    { t: '賽程', h: `${base}live/`, on: p === 'live' || p === 'lineup', sub: [[`${edName(CUR_ED)}賽程`, `${base}live/`], ['線上點單', `${base}live/lineup.html`]] },
    { t: '歷屆', h: `${base}records/`, on: p === 'records', sub: [...eds, ['全部歷屆', `${base}records/`]] },
    { t: '交通與住宿', h: `${base}info/`, on: p === 'info' },
    { t: '其他', on: p === 'faq' || p === 'lost', sub: [['常見問題', `${base}faq/`], ['失物招領', `${base}lost/`]] },
  ];
}

function userHtml() {
  if (OFFLINE) return '';
  const u = who.user;
  if (!u) return `<button class="savatar" data-slogin aria-label="登入" title="以 Google 帳號登入">${icon('user')}</button>`;
  const pic = u.photoURL ? `<img src="${esc(u.photoURL)}" alt="" referrerpolicy="no-referrer">` : `<span>${esc((u.email || '?')[0].toUpperCase())}</span>`;
  return `<div class="sni dd sme"><button class="savatar on" aria-label="帳號" title="${esc(u.email || '')}">${pic}</button>
    <div class="sdd right"><div class="sdme">${esc(u.email || '')}</div><a href="${base}reg/#rec">報名紀錄</a><button data-slogout>登出</button></div></div>`;
}

function drawTop() {
  const top = $('#stop'); if (!top) return;
  top.classList.toggle('open', menuOpen);
  top.innerHTML = `<a class="sbrand" href="${base}" aria-label="交大盃首頁"><img class="swide" src="${base}site/logo-wide.png" alt="交大盃"></a>
    <nav class="snav">${navItems().map(x => `<div class="sni ${x.sub ? 'dd' : ''}${x.sub && subOpen === x.t ? ' mo' : ''}"${x.sub ? ` data-sub="${x.t}"` : ''}>${x.h ? `<a href="${x.h}" class="${x.on ? 'on' : ''}">${x.t}${x.sub ? icon('chevdown') : ''}</a>` : `<button class="sother ${x.on ? 'on' : ''}" aria-haspopup="true">${x.t}${icon('chevdown')}</button>`}
      ${x.sub ? `<div class="sdd">${x.sub.map(([t, h]) => `<a href="${h}">${esc(t)}</a>`).join('')}</div>` : ''}</div>`).join('')}</nav>
    <div class="suser">${userHtml()}</div>
    <button class="smenu" data-smenu aria-label="選單" title="選單">${icon(menuOpen ? 'close' : 'menu')}</button>`;
}

function drawBanner() {
  const el = $('#sbanner'); if (!el) return;
  const b = opt.banner;
  el.hidden = !b;
  if (!b) return;
  el.style.backgroundImage = `linear-gradient(180deg,rgba(10,30,70,.72),rgba(10,30,70,.42) 45%,rgba(10,30,70,.82)),url('${base}site/hero.jpg')`;
  el.innerHTML = `<div class="sbin">${b.sub ? `<p class="sed">${esc(b.sub)}</p>` : ''}<h1>${esc(b.title)}${b.badge ? `<span class="sbadge">${esc(b.badge)}</span>` : ''}</h1></div>`;
}

function drawFoot() {
  const f = $('#sfoot'); if (!f) return;
  const col = (t, items) => `<div class="sfcol"><h4>${t}</h4><ul class="sflist">${items.map(x => `<li>${x}</li>`).join('')}</ul></div>`;
  const ln = (t, h) => `<a href="${h}">${t}</a>`;
  f.innerHTML = `<div class="sfoot2"><div class="sfbrand"><div><img class="swide" src="${base}site/logo-wide.png" alt="交大盃"></div>
      <p class="sfaddr">${icon('pin')}<span>國立陽明交通大學 光復校區 體育館<br>新竹市東區大學路1001號</span></p></div>
    ${col('網站導覽', [ln('公告', `${base}news/`), ln('報名', `${base}reg/#reg`), ln('賽程', `${base}live/`), ln('歷屆成績', `${base}records/`)])}
    ${col('參賽資訊', [ln('交通與住宿', `${base}info/`), ln('常見問題', `${base}faq/`), ln('線上點單', `${base}live/lineup.html`), ln('失物招領', `${base}lost/`)])}
    ${col('聯絡我們', [`<a href="${FB_URL}" target="_blank" rel="noopener">${FB_ICON}粉絲專頁</a>`, `<a href="${GMAIL}" target="_blank" rel="noopener">${icon('mail')}${MAIL}</a>`, `<button class="sfbk" data-fb>${icon('chat')}問題與建議回報</button>`])}</div>
    <div class="sfbot"><span>© 2026${new Date().getFullYear() > 2026 ? ` - ${new Date().getFullYear()}` : ''} 交大盃全國大專校院桌球錦標賽</span><a href="${base}admin/" class="sadm">管理員登入</a></div>`;
}

/** 頁面最上方有照片時，頁首透明疊在照片上；往下捲或沒有照片時是藍底 */
function topState() { document.documentElement.classList.toggle('onph', (!!opt.banner || opt.page === 'home') && scrollY < 30); }
addEventListener('scroll', topState, { passive: true });

/** 在頁面上放共用頁首（最上面）、頁名橫幅與頁尾（最下面）。banner：{ title, sub, badge } 或 null */
export function mountChrome(o = {}) {
  opt = { ...opt, ...o };
  document.body.classList.add('schrome');
  if (!$('#stop')) { const h = document.createElement('header'); h.id = 'stop'; h.className = 'stop'; document.body.prepend(h); }
  if (!$('#sbanner')) { const s = document.createElement('section'); s.id = 'sbanner'; s.className = 'sbanner'; s.hidden = true; $('#stop').after(s); }
  if (!$('#sfoot')) { const f = document.createElement('footer'); f.id = 'sfoot'; document.body.append(f); }
  drawTop(); drawBanner(); drawFoot(); topState();
  if (!mountChrome.done) { mountChrome.done = true; loadHist(); authInit(); }
}
/** 換頁名橫幅（例如賽程頁讀到屆數之後） */
export function setBanner(b) { opt.banner = b; drawBanner(); topState(); }
/** 官網已經讀到歷屆名次時直接給，不用再讀一次 */
export function setHist(list) { hist = list; drawTop(); }

function loadHist() {
  if (OFFLINE) return;
  fetch(`${FIREBASE.databaseURL}/history.json`).then(r => (r.ok ? r.json() : null)).then(h => { if (h) { hist = mergeHistory(h); drawTop(); } }).catch(() => {});
}

/** 點頭像先說明用途，確定後才開 Google 登入（登入完留在原本的頁面） */
function askLogin() {
  let d = $('#slog');
  if (!d) { d = document.createElement('dialog'); d.id = 'slog'; d.className = 'slog'; document.body.append(d); }
  d.innerHTML = `<div class="slogin"><button class="slogx" data-slogx aria-label="關閉">${icon('close')}</button><h2>登入</h2><p>登入後可進行報名與查看報名紀錄</p><button class="btn" data-sgo>以 Google 帳號登入</button></div>`;
  d.showModal();
}

/** Google 登入：和報名系統、線上點單共用同一個登入（Firebase 的 reg app） */
async function authInit() {
  if (OFFLINE) return;
  try {
    const [app, au] = await Promise.all([import(`${SDK}firebase-app.js`), import(`${SDK}firebase-auth.js`)]);
    const a = app.getApps().find(x => x.name === 'reg') || app.initializeApp(FIREBASE, 'reg');
    const auth = au.getAuth(a);
    who.signIn = () => au.signInWithPopup(auth, new au.GoogleAuthProvider()).catch(() => {});
    who.signOut = () => au.signOut(auth);
    au.onAuthStateChanged(auth, u => { who.ready = true; who.user = u; drawTop(); });
  } catch (e) { /* 連不上就不顯示頭像 */ }
}

document.addEventListener('click', ev => {
  const t = ev.target;
  if (t.closest('[data-smenu]')) { menuOpen = !menuOpen; subOpen = ''; drawTop(); return; }
  // 手機：有細項的先展開，不直接跳頁；點細項後收起選單（同一頁只換 # 時不會重新載入）
  const sub = PHONE.matches && t.closest('.snav .dd > a, .snav .dd > .sother');
  if (sub) { ev.preventDefault(); const k = sub.parentElement.dataset.sub; subOpen = subOpen === k ? '' : k; document.querySelectorAll('.snav .dd').forEach(x => x.classList.toggle('mo', x.dataset.sub === subOpen)); return; }
  if (menuOpen && t.closest('.snav a')) { menuOpen = false; subOpen = ''; setTimeout(drawTop, 0); return; }
  if (t.closest('[data-slogin]')) { askLogin(); return; }
  if (t.closest('[data-sgo]')) { $('#slog').close(); if (who.signIn) who.signIn(); return; }
  if (t.closest('[data-slogx]') || t.id === 'slog') { $('#slog').close(); return; }
  if (t.closest('[data-slogout]')) { if (who.signOut) who.signOut(); return; }
  // 「其他」與頭像本身不跳頁，點了展開；點到選單外就收起來
  const other = t.closest('.sother, .sme > .savatar');
  document.querySelectorAll('.sni.tap').forEach(x => { if (!other || x !== other.parentElement) x.classList.remove('tap'); });
  if (other) other.parentElement.classList.toggle('tap');
});
