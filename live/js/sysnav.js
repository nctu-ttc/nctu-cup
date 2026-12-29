// 工作人員頁面共用的頁首導覽：「管理首頁」＋「切換系統」選單（分成比賽當天與籌辦兩組）。
// 自己帶樣式，抽籤系統（另一份 CSS）也能直接用。
const GROUPS = [
  ['比賽當天', [['desk', '大會台', 'live/desk.html'], ['live', '賽程', 'live/'], ['ref', '裁判紀錄區', 'live/ref.html'], ['checkin', '簽到處', 'live/checkin.html'], ['lost', '失物招領', 'lost/admin.html']]],
  ['籌辦', [['prep', '籌備時程', 'prep/'], ['regadmin', '報名管理', 'reg/admin.html'], ['draw', '抽籤系統', 'draw/'], ['docs', '文件', 'docs/'], ['venue', '場佈地圖', 'venue/'], ['manage', '場務管理', 'venue/manage.html'], ['handover', '交接', 'handover/'], ['guide', '功能總覽', 'guide/']]],
];
const CHEV = '<svg class="icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>';

const CSS = `
.top-nav.sysn, .top .top-nav.sysn { display: flex; align-items: center; gap: 6px; }
.sysn > a, .sysn .sysbtn { color: #fff; font: inherit; font-size: 14px; text-decoration: none; background: none; border: 1px solid rgba(255,255,255,.45); border-radius: 6px; padding: 5px 10px; cursor: pointer; display: inline-flex; align-items: center; gap: 4px; white-space: nowrap; }
.sysn > a:hover, .sysn .sysbtn:hover, .sysm.open .sysbtn { background: rgba(255,255,255,.14); }
.sysn > a.on { background: #fff; color: #173a73; }
.sysn .sysbtn .icon { width: 14px; height: 14px; }
.sysm { position: relative; }
.sysdd { display: none; position: absolute; right: 0; top: calc(100% + 6px); z-index: 70; background: #fff; border-radius: 10px; box-shadow: 0 12px 32px rgba(20,35,59,.25); padding: 8px; min-width: 300px; grid-template-columns: 1fr 1fr; gap: 0 8px; }
.sysm.open .sysdd { display: grid; }
.sysg { display: flex; flex-direction: column; }
.sysg b { font-size: 12px; color: #7a8494; padding: 4px 10px 6px; font-weight: 500; }
.top .sysdd .sysg a, .sysdd .sysg a { color: #1f2a3a; text-decoration: none; font-size: 14px; padding: 7px 10px; border-radius: 6px; white-space: nowrap; border: 0; }
.top .sysdd .sysg a:hover, .sysdd .sysg a:hover { background: #eef3fb; }
.top .sysdd .sysg a.on, .sysdd .sysg a.on { color: #173a73; font-weight: 700; background: #eef3fb; }
@media (max-width: 640px) { .sysdd { position: fixed; left: 12px; right: 12px; top: 64px; min-width: 0; } }
`;
let styled = false;
function style() {
  if (styled || typeof document === 'undefined') return;
  styled = true;
  const el = document.createElement('style'); el.textContent = CSS; document.head.append(el);
  document.addEventListener('click', ev => {
    const b = ev.target.closest('[data-sysm]');
    document.querySelectorAll('.sysm.open').forEach(x => { if (!b || x !== b.parentElement) x.classList.remove('open'); });
    if (b) b.parentElement.classList.toggle('open');
  });
  document.addEventListener('keydown', ev => { if (ev.key === 'Escape') document.querySelectorAll('.sysm.open').forEach(x => x.classList.remove('open')); });
}

/** 工作人員頁首左邊：字版標誌、系統名稱、屆數。href 空白時標誌不能點（裁判紀錄區） */
export function staffHead(name, sub, root, href = `${root}admin/`) {
  const img = `<img class="shw" src="${root}site/logo-wide.png" width="136" height="60" alt="交大盃">`;
  return `${href ? `<a class="shl" href="${href}">${img}</a>` : `<span class="shl">${img}</span>`}<div class="shn"><h1>${name}</h1>${sub ? `<div class="sub">${sub}</div>` : ''}</div>`;
}

/**
 * cur：目前所在的系統（home 表示管理首頁）；root：本頁到網站根目錄的相對路徑；blank：其他系統另開分頁（大會台用）
 */
export function sysNav(cur, root, blank = false) {
  style();
  const tgt = k => (blank && k !== cur ? ' target="_blank" rel="noopener"' : '');
  const groups = GROUPS.map(([g, l]) => `<div class="sysg"><b>${g}</b>${l.filter(([k]) => !(cur === 'desk' && k === 'draw')).map(([k, t, p]) => `<a class="${k === cur ? 'on' : ''}" href="${root}${p}"${tgt(k)}>${t}</a>`).join('')}</div>`).join('');
  return `<nav class="top-nav sysn" aria-label="切換系統"><a class="${cur === 'home' ? 'on' : ''}" href="${root}admin/"${tgt('home')}>管理首頁</a>
    <div class="sysm"><button type="button" class="sysbtn" data-sysm aria-haspopup="true">切換系統${CHEV}</button><div class="sysdd">${groups}</div></div></nav>`;
}
