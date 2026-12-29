// 籌備時程：要做的事、什麼時候做、誰做。日期不寫死：
//   off 是離比賽第一天幾天（負的是之前）；tl 是報名設定裡的日期（plus 再加幾天），所以改比賽日期或報名期程，這裡會一起動。
// 每屆改過的（負責人、完成、日期、說明、新增的事項）存在 {第 N 屆}/desk/todo/{id}；下一屆會沿用日期、說明與新增的事項。
// 內容整理自第十三屆的準備時程與待辦核對表；姓名、連結不寫在程式裡。
export const PHASES = [['a', '暑假到開學'], ['b', '報名前'], ['c', '報名期間'], ['d', '抽籤與籤表'], ['e', '賽前三週'], ['f', '比賽當週'], ['g', '比賽當天'], ['h', '賽後']];
const T = (id, ph, when, name, role, note = '', link = '') => ({ id, ph, ...(typeof when === 'number' ? { off: when } : { tl: when[0], plus: when[1] || 0 }), name, role, note, link });
export const TASKS = [
  T('rule', 'a', -96, '決定比賽日期，完成企劃書與競賽規程', '總召', '先和指導老師確認不會撞到其他聯賽，再按上方的「比賽日期」填好。', 'docs'),
  T('book', 'a', -96, '提出場地申請', '總召', '體育館和綜合球館都要。提醒教練場地器材、獎盃獎牌、冠名紅布條。'),
  T('head', 'a', -92, '粉專換頭貼、選貼文模板', '文宣'),
  T('ann', 'a', -82, '粉專公告比賽日期與項目', '文宣', '日期和場地確定後才公告。'),
  T('apply', 'a', -82, '向課外組提出活動申請', '社長', '線上填活動申請表並附企劃書，重點是預算。申請單印出來給指導老師簽名。', 'docs'),
  T('form', 'b', -68, '填好報名設定並測試報名', '執秘', '名額、費用、匯款帳號、期程都要核對。測試完清除報名資料。', 'regadmin'),
  T('pubrule', 'b', -62, '公告競賽規程與報名時間', '總召', '', 'docs'),
  T('seat', 'b', -59, '通知教練即將報名，確認要預留的隊伍數', '總召', '預留數填在報名管理的「主辦預留」。', 'regadmin'),
  T('post', 'b', ['open', -2], '排程報名開始的貼文', '文宣'),
  T('open', 'c', ['open'], '報名開始', '總召', '開放後在群組說一聲。第一週每天看有限額的項目還剩多少。', 'regadmin'),
  T('pay', 'c', ['close'], '每日核對匯款與報名內容', '總務', '項目、數量、匯款總和要相符，到報名截止為止。', 'regadmin'),
  T('close', 'c', ['close'], '報名與匯款截止', '執秘'),
  T('wait', 'c', ['waitMailStart'], '寄候補信', '執秘', '在報名管理遞補後逐一寄出，候補信寄完的日期看報名設定。', 'regadmin'),
  T('edit', 'c', ['editClose'], '名單修改截止，交叉做總檢查', '全員', '社會組的隊長也要補齊。', 'regadmin'),
  T('room', 'd', ['drawAt', -7], '借抽籤場地', '競賽'),
  T('list', 'd', ['editClose', 1], '公告參賽名單', '總召'),
  T('blank', 'd', ['drawAt', -1], '名單校正、規劃空白籤表', '競賽', '抽籤要分開同校，先看每個項目哪一校人最多。', 'draw'),
  T('refs', 'd', ['drawAt'], '確認裁判人數與吃飯時間', '執秘', '香山和校內各要幾位，先和教練確認。'),
  T('draw', 'd', ['drawAt'], '抽籤', '競賽', '幹部與顧問出席。', 'draw'),
  T('sheet', 'd', ['drawAt', 4], '完成籤表與時間表', '競賽', '檢查：報名的人都在籤表上、校名和姓名相符、場次編號連續。', 'draw'),
  T('bookgo', 'd', ['drawAt', 4], '開始製作秩序冊', '文宣', '封面和贊助商廣告頁先做。', 'docs'),
  T('pub', 'd', ['publish'], '公布籤表與時間表', '總召', '大會台匯入後按「公開賽程」，再發粉專。', 'desk'),
  T('tool', 'e', -19, '清點文具與物品', '場務', '先看隊窩有什麼，再列要買的。', 'manage'),
  T('car', 'e', -20, '統計隊內停車證張數', '總召', '在群組統計，先問教練那邊夠不夠。'),
  T('party', 'e', -24, '訂慶功餐廳', '執秘', '先問畢業學長姐和教練，再統計人數。'),
  T('duty', 'e', -15, '場佈工作分配', '場務', '先給幹部看，確認後公告到大群組。', 'manage'),
  T('park', 'e', -11, '申請臨時停車證、借大會桌', '社長', '停車證找駐警隊，步驟在文件頁。大會桌五桌請教練向體育室借。', 'docs'),
  T('slide', 'e', -11, '更新裁判訓練簡報', '執秘', '由一個人負責做簡報並向球隊裁判說明。內容包含掃碼登入、記分、簽名、未到回報，附上裁判加入社群的說明。', 'ref'),
  T('refroom', 'e', -9, '借裁判訓練場地', '執秘'),
  T('bookok', 'e', -8, '完成秩序冊並校稿', '文宣', '', 'docs'),
  T('snack', 'e', -8, '訂裁判訓練的點心飲料', '球經', '先問有沒有人不吃。'),
  T('print', 'e', -7, '送印', '文宣', '要印的、份數、給誰印都在文件頁。先和影印店、教練說一聲。', 'docs'),
  T('rcpt', 'e', -7, '準備繳費證明', '總務', '', 'docs'),
  T('meal', 'e', -6, '訂比賽當天便當與點心', '球經', '統計球隊、大會、裁判人數，記得問素食。'),
  T('bookpub', 'e', -6, '公布秩序冊', '總召'),
  T('import', 'f', -5, '大會台匯入資料並測試', '競賽', '籤表、名單、時間表、停車證、裁判名單都匯入，照功能總覽的檢查清單測一次。', 'desk'),
  T('cash', 'f', -4, '準備現金', '總務', '1. 個人賽獎金用散鈔，團體賽獎金另外一包。\n2. 兩天的餐費分開裝。\n3. 裁判費第二天發，另備信封。\n4. 50 元硬幣給現場買停車證的人。'),
  T('pack', 'f', -4, '分裝文件', '總召', '1. 裁臨時學生證，兩聯中間蓋章。\n2. 裁決賽籤，分開冠軍籤和亞軍籤。\n3. 裁桌號白邊，讓數字置中。\n4. 文件放風琴夾並標名稱。\n5. 簽到處的東西裝一箱，包含印章。', 'docs'),
  T('train', 'f', -2, '球隊裁判行前訓練', '執秘', '說明裁判系統與場佈事項。比賽前要讓每個人都用手機試記一場。', 'ref'),
  T('setup', 'f', -1, '場佈', '場務', '先確認籃球隊、排球隊的練球時間。', 'venue'),
  T('d1', 'g', 0, '比賽第一天', '全員', '帶紅包袋和獎金。', 'desk'),
  T('d2', 'g', 1, '比賽第二天', '全員', '', 'desk'),
  T('result', 'h', 2, '公布成績報告', '文宣', '', 'desk'),
  T('carback', 'h', 2, '退還停車證並繳費', '社長'),
  T('money', 'h', 6, '完成收支表', '總務', '收據都要留。海報或秩序冊要報帳時附一份樣本。'),
  T('report', 'h', 6, '繳交活動成果報告書', '社長'),
  T('hand', 'h', 21, '寫交接', '全員', '', 'handover'),
  T('arch', 'h', 95, '封存這一屆', '總召', '在管理首頁的「設定」分頁封存，系統會換到下一屆。', 'home'),
];
/** 連到哪個系統：[名稱, 網址] */
export const LINKS = { docs: ['文件', 'docs/'], regadmin: ['報名管理', 'reg/admin.html'], draw: ['抽籤系統', 'draw/'], desk: ['大會台', 'live/desk.html'], manage: ['場務管理', 'venue/manage.html'], venue: ['場佈地圖', 'venue/'], ref: ['裁判紀錄區', 'live/ref.html'], handover: ['交接', 'handover/'], home: ['管理首頁', 'admin/'] };

const p2 = n => String(n).padStart(2, '0');
export const day = v => { const m = String(v || '').match(/^(\d{4})-(\d\d)-(\d\d)/); return m ? new Date(Number(m[1]), m[2] - 1, Number(m[3]), 12) : null; };
export const ymd = d => (d ? `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}` : '');
export const shift = (v, n) => { const d = day(v); if (!d) return ''; d.setDate(d.getDate() + n); return ymd(d); };
export const diff = (a, b) => { const x = day(a), y = day(b); return x && y ? Math.round((x - y) / 864e5) : 0; };
export const mdw = v => { const d = day(v); return d ? `${d.getMonth() + 1}/${d.getDate()}（${'日一二三四五六'[d.getDay()]}）` : ''; };
export const today = () => ymd(new Date());

/** 合併預設、上一屆改過的、這一屆改過的，算出日期並排序 */
export function todoList(settings, cur = {}, prev = {}) {
  const s = settings || {}, d1 = (s.dates || [])[0], tl = s.timeline || {}, ids = new Set(TASKS.map(t => t.id));
  const own = [prev, cur].flatMap(o => Object.entries(o || {}).filter(([id, x]) => x && x.name && !ids.has(id)).map(([id]) => id));
  const all = [...TASKS, ...[...new Set(own)].map(id => ({ id, custom: true, role: '', note: '', link: '' }))];
  return all.map(t => {
    const a = cur[t.id] || {}, b = prev[t.id] || {}, pick = k => a[k] ?? b[k] ?? t[k];
    const off = a.off ?? b.off, linked = t.tl && off == null;
    const date = linked ? shift(String(tl[t.tl] || '').slice(0, 10), t.plus) : d1 ? shift(d1, off ?? t.off ?? 0) : '';
    const time = linked && !t.plus && /T/.test(tl[t.tl] || '') ? String(tl[t.tl]).slice(11, 16) : '';
    const n = off ?? t.off ?? 0;
    return { ...t, name: pick('name') || '', note: pick('note') || '', ph: t.ph || (n > 1 ? 'h' : n >= 0 ? 'g' : n >= -6 ? 'f' : n >= -21 ? 'e' : n >= -34 ? 'd' : n >= -57 ? 'c' : n >= -70 ? 'b' : 'a'), linked: linked && !t.plus, date, time, by: a.by || '', chk: a.chk || '', ok: !!a.ok, del: !!pick('del'), moved: off != null };
  }).filter(t => !t.del).sort((x, y) => (x.date || '9').localeCompare(y.date || '9') || TASKS.findIndex(t => t.id === x.id) - TASKS.findIndex(t => t.id === y.id));
}
/** 接下來要做的：逾期的在前，再來是最近的 */
export const nextUp = (list, n = 3) => list.filter(t => !t.ok && t.date).slice(0, n);
export function when(date) {
  const n = diff(date, today());
  return n < 0 ? { t: `逾期 ${-n} 天`, late: true } : n === 0 ? { t: '今天', soon: true } : n === 1 ? { t: '明天', soon: true } : { t: `${n} 天後`, soon: n <= 7 };
}
/** 企劃書的籌備時程用：抓得到日期的給確切日期，太早的只寫初、中、底 */
export const rough = v => { const d = day(v); return d ? `${d.getMonth() + 1} 月${d.getDate() <= 10 ? '初' : d.getDate() <= 20 ? '中' : '底'}` : ''; };

// ---------------- 幹部名單：和「交接」是同一份（handover/e屆數），填一次兩邊都有 ----------------
export const ROLES = ['總召', '執秘', '競賽', '總務', '文宣', '場務', '球經', '社長'];
const split = s => String(s || '').split(/[、,，;；\s]+/).map(x => x.trim()).filter(Boolean);
export const crewOf = raw => Object.entries(raw || {}).filter(([, x]) => x && x.r).map(([id, x]) => ({ id, r: x.r, n: x.n || '', o: x.o || 0, t: !!x.t })).sort((a, b) => a.o - b.o);
/** 某個職位的人，例如 總召 → 王小明；沒設定就回傳職位 */
export const roleNames = (crew, role) => { const c = crew.filter(x => x.r.startsWith(role) || role.startsWith(x.r)); return c.map(x => x.n).filter(Boolean).join('、') || role; };
/** 負責人選單；role 是預設職位，沒選時顯示那個職位的人 */
export function whoSelect(crew, val, attr, role, esc) {
  const names = [...new Set(crew.flatMap(x => split(x.n)))], opts = [...names, ...(val && !names.includes(val) && !crew.some(x => x.r === val) ? [val] : [])];
  return `<select ${attr}><option value="">${esc(role ? roleNames(crew, role) : '未指定')}</option>${crew.map(x => `<option value="${esc(x.r)}" ${x.r === val ? 'selected' : ''}>${esc(x.r)}</option>`).join('')}${opts.length ? `<optgroup label="姓名">${opts.map(n => `<option value="${esc(n)}" ${n === val ? 'selected' : ''}>${esc(n)}</option>`).join('')}</optgroup>` : ''}</select>`;
}
/** 幹部名單的填寫區；欄位用 data-crew="id|r" 或 "id|n" */
export const crewForm = (crew, esc, icon) => `<div class="crew">${crew.map(x => `<div><input data-crew="${esc(x.id)}|r" value="${esc(x.r)}" maxlength="20" aria-label="職位"><input data-crew="${esc(x.id)}|n" value="${esc(x.n)}" maxlength="80" placeholder="姓名，多位用、分開" aria-label="姓名">${x.t ? '<span></span>' : `<button class="btn ghost sm" data-crewdel="${esc(x.id)}" aria-label="刪除" title="刪除">${icon('close')}</button>`}</div>`).join('')}
  <div><button class="btn ghost sm" data-crewadd>${icon('plus')}職位</button></div></div>`;
/** 名單是空的就先放常用職位，負責人選單一開始就能選；write 收到要補寫的路徑（只寫職位與順序，不動姓名） */
export const crewInit = (raw, write) => {
  if (crewOf(raw).length) return raw;
  const up = {}, out = {}; ROLES.forEach((r, i) => { const id = `r${i + 1}`; out[id] = { ...(raw || {})[id], r, o: i + 1 }; up[`${id}/r`] = r; up[`${id}/o`] = i + 1; });
  if (write) write(up); return out;
};
/** 新增職位要寫進資料庫的內容 */
export const crewSeed = crew => (crew.length ? { [`r${Date.now().toString(36)}`]: { r: '新職位', o: Math.max(...crew.map(x => x.o)) + 1 } } : Object.fromEntries(ROLES.map((r, i) => [`r${i + 1}`, { r, o: i + 1 }])));
