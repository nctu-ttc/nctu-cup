// 交大盃自動備份（Google Apps Script）
// 報名開始到比賽結束，每天晚上 11 點多存一份到 Google 雲端硬碟；比賽當天中午 12 點多再存一份。其他時間不備份。
// 每次存兩個檔：賽程（含比分、名單）與報名（含匯款資料）。超過 30 天的自動移到垃圾桶。
// 日期自動讀網站的設定：報名開始時間在「報名管理」，比賽日期在大會台「資料設定」，換屆後不用改這裡。
// 執行者的 Google 帳號必須是 Firebase 專案的擁有者或編輯者。檔案有個資，資料夾不要分享。
// 設定步驟：
// 1. 到 script.google.com「新增專案」（不要和寄信通知放同一個專案），把這份程式貼進 Code.gs。
// 2. 專案設定勾選「在編輯器中顯示 appsscript.json」，把下方 MANIFEST 的內容貼進 appsscript.json。
// 3. 選擇函式 setup 按「執行」，依畫面授權。會立刻存一份，雲端硬碟會出現「交大盃自動備份」資料夾。

const DB = 'https://nctu-ttc-default-rtdb.asia-southeast1.firebasedatabase.app';
const FOLDER = '交大盃自動備份';
const KEEP_DAYS = 30;
const DAY = 86400000;
const ymd = t => Utilities.formatDate(new Date(t), 'Asia/Taipei', 'yyyy-MM-dd');

/** 讀資料庫；網路不穩時最多試 3 次 */
function read(path) {
  for (let i = 1; ; i++) {
    let msg;
    try {
      const res = UrlFetchApp.fetch(`${DB}/${path}.json`, { headers: { Authorization: `Bearer ${ScriptApp.getOAuthToken()}` }, muteHttpExceptions: true });
      if (res.getResponseCode() === 200) return JSON.parse(res.getContentText());
      msg = `HTTP ${res.getResponseCode()} ${res.getContentText().slice(0, 200)}`;
    } catch (e) { msg = e.message; }
    if (i === 3) throw new Error(`讀取 ${path} 失敗：${msg}`);
    Utilities.sleep(5000);
  }
}

/** 目前這一屆與備份期間 */
function season() {
  const cur = read('cur') || { live: 't13', reg: 'r14' };
  const tl = read(`reg/${cur.reg}/tl`) || {};
  // 比賽日期：大會台與報名設定都看，上一屆還沒封存時也抓得到這一屆的日期
  const dates = path => { try { return (JSON.parse(read(path) || '{}') || {}).dates || []; } catch (e) { return []; } };
  const days = [...dates(`${cur.live}/pub/meta`), ...dates(`reg/${cur.reg}/settings`)].filter(Boolean).sort();
  // 兩邊都沒填日期時，先備份到報名截止後 60 天
  const to = days.length ? days[days.length - 1] : tl.close ? ymd(tl.close + 60 * DAY) : '';
  return { cur, days, from: tl.open ? ymd(tl.open) : '', to };
}

function night() {
  const s = season(), today = ymd(Date.now());
  if (s.from && s.to && today >= s.from && today <= s.to || s.days.includes(today)) save(s.cur);
  clean();
}
function noon() {
  const s = season();
  if (s.days.includes(ymd(Date.now()))) save(s.cur);
}

function save(cur) {
  const at = new Date(), n = cur.live.replace(/\D/g, '');
  const name = k => `第${n}屆 ${Utilities.formatDate(at, 'Asia/Taipei', 'yyyy-MM-dd HHmm')} ${k}.json`;
  const live = read(cur.live), reg = read(`reg/${cur.reg}`);
  if (live) put(name('賽程'), { root: cur.live, at: at.toISOString(), data: live });
  if (reg) put(name('報名'), reg);
}
function put(name, data) {
  Drive.Files.create({ name, parents: [folder()], mimeType: 'application/json' }, Utilities.newBlob(JSON.stringify(data), 'application/json', name));
}
function folder() {
  const props = PropertiesService.getScriptProperties(), id = props.getProperty('folder');
  if (id) try { if (!Drive.Files.get(id, { fields: 'trashed' }).trashed) return id; } catch (e) { /* 被刪掉就重建 */ }
  const f = Drive.Files.create({ name: FOLDER, mimeType: 'application/vnd.google-apps.folder' });
  props.setProperty('folder', f.id);
  return f.id;
}
function clean() {
  const before = new Date(Date.now() - KEEP_DAYS * DAY).toISOString();
  const r = Drive.Files.list({ q: `'${folder()}' in parents and trashed = false and createdTime < '${before}'`, pageSize: 200, fields: 'files(id)' });
  (r.files || []).forEach(f => Drive.Files.update({ trashed: true }, f.id));
}

/** 立刻存一份：重要操作前可以手動執行 */
function backupNow() { save(season().cur); }

function setup() {
  ScriptApp.getProjectTriggers().forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('night').timeBased().everyDays(1).atHour(23).create();
  ScriptApp.newTrigger('noon').timeBased().everyDays(1).atHour(12).create();
  backupNow();
  const s = season();
  console.log(`設定完成，已存一份到「${FOLDER}」。備份期間：${s.from && s.to ? `${s.from} 到 ${s.to}` : '網站還沒設定報名時間，設定後會自動開始'}`);
}

/* MANIFEST（appsscript.json）
{
  "timeZone": "Asia/Taipei",
  "runtimeVersion": "V8",
  "dependencies": {
    "enabledAdvancedServices": [{ "userSymbol": "Drive", "serviceId": "drive", "version": "v3" }]
  },
  "oauthScopes": [
    "https://www.googleapis.com/auth/firebase.database",
    "https://www.googleapis.com/auth/userinfo.email",
    "https://www.googleapis.com/auth/script.external_request",
    "https://www.googleapis.com/auth/script.scriptapp",
    "https://www.googleapis.com/auth/drive.file"
  ]
}
*/
