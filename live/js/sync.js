// 同步更新：日期、屆數、名額、費用只存一份（報名設定）。改之前先列出會一起更新的地方，確認後才存。
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/** 改哪一類，會一起更新哪些地方 */
export const PLACES = {
  day: ['官網：首頁日期、時程', '報名頁：比賽日期', '籌備時程：每件事的日期', '文件：企劃書、競賽規程、秩序冊、時間軸', '大會台：比賽日期'],
  tl: ['官網：首頁時程與報名按鈕', '報名頁：開放與截止時間', '籌備時程：報名、抽籤相關事項', '文件：企劃書、競賽規程'],
  name: ['官網：標題', '報名頁：標題', '文件：企劃書、競賽規程、秩序冊', '大會台：名稱、屆數'],
  fee: ['報名頁：應繳金額', '文件：競賽規程、企劃書的收入'],
  quota: ['報名頁：名額與候補', '文件：競賽規程'],
  bank: ['報名頁：匯款資訊', '文件：競賽規程'],
};
let skip = false;
/**
 * kind：PLACES 的類別；rows：[[欄位, 原本, 改成]]；move：改比賽日期時相差幾天（可以一起移動報名期程）
 * 回傳 null（取消）或 { move: 期程要不要一起移 }
 */
export function askSync(kind, rows, move = 0) {
  if (skip && kind !== 'day') return Promise.resolve({ move: false });
  return new Promise(res => {
    const h = document.createElement('div');
    h.innerHTML = `<div class="modal-bg"><div class="modal syncm" role="dialog" aria-modal="true" style="width:min(480px,100%)"><h2>同步更新</h2>
      ${rows.map(([l, a, b]) => `<p style="margin:8px 0"><span class="muted">${esc(l)}</span><br>${a ? `<s class="muted">${esc(a)}</s>　` : ''}<b>${esc(b || '空白')}</b></p>`).join('')}
      <p style="margin:14px 0 4px">會一起更新</p><ul style="margin:0;padding-left:20px;line-height:1.8">${PLACES[kind].map(x => `<li>${esc(x)}</li>`).join('')}</ul>
      ${move ? `<label style="display:flex;gap:8px;align-items:center;margin-top:14px"><input type="checkbox" data-mv checked>報名、抽籤期程一起${move > 0 ? '延後' : '提前'} ${Math.abs(move)} 天</label>` : ''}
      ${kind === 'day' ? '' : '<label class="muted" style="display:flex;gap:8px;align-items:center;margin-top:14px"><input type="checkbox" data-skip>這次不再詢問</label>'}
      <div class="row" style="justify-content:flex-end;gap:8px;margin-top:16px"><button class="btn ghost" data-sno>取消</button><button class="btn" data-syes>確認更新</button></div></div></div>`;
    document.body.append(h);
    const done = v => { const k = h.querySelector('[data-skip]'); if (v && k && k.checked) skip = true; h.remove(); document.removeEventListener('keydown', esck, true); res(v); };
    const esck = ev => { if (ev.key === 'Escape') { ev.stopPropagation(); done(null); } };
    document.addEventListener('keydown', esck, true);
    h.addEventListener('click', ev => {
      ev.stopPropagation();
      if (ev.target.closest('[data-syes]')) done({ move: !!(h.querySelector('[data-mv]') || {}).checked }); else if (ev.target.closest('[data-sno]') || ev.target.classList.contains('modal-bg')) done(null);
    });
    h.querySelector('[data-syes]').focus();
  });
}
/** 報名期程整批移動幾天，時間不變 */
export const moveTl = (tl, n) => Object.fromEntries(Object.entries(tl || {}).map(([k, v]) => {
  const m = String(v || '').match(/^(\d{4})-(\d\d)-(\d\d)(.*)$/); if (!m) return [k, v];
  const d = new Date(Date.UTC(m[1], m[2] - 1, Number(m[3]) + n)); return [k, `${d.toISOString().slice(0, 10)}${m[4]}`];
}));
/** 大會台的賽事資料（pub/meta 是 JSON 字串）換上報名設定的名稱、屆數、日期；沒有變就回傳 null */
export function metaWith(meta, s) {
  let m; try { m = typeof meta === 'string' ? JSON.parse(meta) : meta || {}; } catch (e) { return null; }
  const next = { ...m, title: s.title || m.title, edition: s.edition || m.edition, dates: (s.dates || []).filter(Boolean).length ? s.dates : m.dates };
  if (m.edition && next.edition !== m.edition && String(m.annTitle || '').includes(m.edition)) next.annTitle = m.annTitle.split(m.edition).join(next.edition);
  return JSON.stringify(next) === JSON.stringify(m) ? null : JSON.stringify(next);
}
