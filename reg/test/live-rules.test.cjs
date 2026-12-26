// 資料庫規則測試（賽程、裁判、回饋、管理員）：cd reg/test && npm i targaryen@3 && node live-rules.test.cjs
const targaryen = require('targaryen');
const rules = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, '../../live/database.rules.json'), 'utf8'));
const T = 1800000000000, CODE = '123456';
const anon = { uid: 'n1', token: {} }, ref = { uid: 'r1', token: {} };
const user = e => ({ uid: 'u_' + e.split('@')[0], token: { email: e, email_verified: true } });
const ADM = user('nctuttc@gmail.com'), TMP = user('tmp@gmail.com'), CAP = user('cap@gmail.com');
const mk = (over = {}) => ({
  cur: { live: 't14', reg: 'r14' }, admins: { 'tmp@gmail,com': { email: 'tmp@gmail.com', until: T + 1e6 }, 'cap@gmail,com': { email: 'x', until: 0 } },
  t13: { lock: true, sign: { x: { sc: '1', ts: 1 } }, pub: { m: { x: { tables: '[1]', confirmed: 'true' } } } },
  t14: { desk: { refcode: CODE }, refauth: { r1: CODE }, reftry: { n1: T - 100 }, teamacl: { K: { 'cap@gmail,com': 'owner' } }, pub: { m: { x: { tables: '[1]', g: '[]' }, z: { tables: '[]' } } }, rf: { x: { refs: '{"1":"王"}' } }, ...over },
  fbts: { n1: T - 100 }, cts: { n1: T - 100 }, venue: { items: { a: { t: 'x' } }, who: { a: '王' } },
});
let n = 0, bad = 0;
const ok = (name, got, want) => { n++; if (got !== want) { bad++; console.log(`FAIL ${name}：${got}，應為 ${want}`); } };
const up = (d, who, x) => targaryen.database(rules, d).as(who).update('/', x, T).allowed;
const rd = (d, who, p) => targaryen.database(rules, d).as(who).read(p, T).allowed;
const D = mk();
// 裁判登記
ok('裁判記分', up(D, ref, { 't14/pub/m/x/g': '[[11,5]]', 't14/rf/x/refs': '{"1":"李"}', 't14/rf/x/reflog': '[]', 't14/pub/m/x/u': T, 't14/rf/x/gb': '["李"]' }), true);
ok('裁判團體賽記分', up(D, ref, { 't14/pub/m/x/pts/0/g': '[[11,5]]', 't14/pub/m/x/pts/0/table': '1', 't14/rf/x/pts/0/ref': '"李"', 't14/rf/x/pts/0/gb': '["李"]' }), true);
ok('裁判結束本場', up(D, ref, { 't14/pub/m/x/fin': `${T}`, 't14/rf/x/absent': null }), true);
ok('裁判存簽名', up(D, ref, { 't14/sign/x': { sc: '3:0', ts: T } }), true);
ok('裁判更新版本標記', up(D, ref, { 't14/pub/v': T }), true);
ok('沒有密碼不能記分', up(D, anon, { 't14/pub/m/x/g': '[[11,5]]' }), false);
ok('沒有密碼不能登記裁判', up(D, anon, { 't14/rf/x/refs': '{}' }), false);
ok('還沒分配桌次不能記分', up(D, ref, { 't14/pub/m/z/g': '[[11,5]]' }), false);
ok('裁判姓名不能寫到公開的位置', up(D, ref, { 't14/pub/m/x/refs': '{}' }), false);
ok('不存在的場次不能存簽名', up(D, ref, { 't14/sign/q': { sc: '1', ts: T } }), false);
// 誰看得到
ok('外人讀公開賽程', rd(D, null, 't14/pub'), true);
for (const [w, a, want] of [['外人', null, false], ['匿名', anon, false], ['裁判', ref, true], ['管理員', ADM, true], ['有期限的管理員', TMP, true]]) ok(`${w}讀裁判姓名`, rd(D, a, 't14/rf'), want);
ok('封存後裁判也讀不到', rd(mk({ lock: true }), ref, 't14/rf'), false);
for (const p of ['admins', 't14/desk', 't14/online', 't14/sign', 'feedback', 'contact', 'venue/who', 'handover', 'reg/r14/priv']) ok(`外人讀 ${p}`, rd(D, null, p), false);
ok('外人讀場務項目', rd(D, null, 'venue/items'), true);
// 猜密碼與洗版的間隔
ok('太快再猜一次', up(D, anon, { 't14/refauth/n1': '1', 't14/reftry/n1': T }), false);
ok('刪掉猜密碼的計時', up(D, anon, { 't14/reftry/n1': null }), false);
ok('刪掉回饋的計時', up(D, anon, { 'fbts/n1': null }), false);
ok('刪掉聯繫我們的計時', up(D, anon, { 'cts/n1': null }), false);
const D2 = mk({ reftry: { n1: T - 4000 } });
ok('3 秒後可以再試', up(D2, anon, { 't14/refauth/n1': '1', 't14/reftry/n1': T }), true);
// 只有目前這一屆能寫入
ok('在不存在的屆次塞資料', up(D, anon, { 't9999/online/n1_a': { r: 'ref', ts: T } }), false);
ok('在不存在的屆次存簽名', up(D, null, { 't9999/sign/x': { sc: '1', ts: T } }), false);
ok('在不存在的屆次送密碼', up(D, anon, { 't9999/refauth/n1': '1', 't9999/reftry/n1': T }), false);
// 封存後
ok('封存後外人刪簽名', up(D, null, { 't13/sign/x': null }), false);
ok('封存後外人刪比分', up(D, null, { 't13/pub/m/x/g': null }), false);
// 目前連線
ok('外人冒充大會台', up(D, anon, { 't14/online/n1_a': { r: 'desk', ts: T, n: '假' } }), false);
ok('外人冒充裁判', up(D, anon, { 't14/online/n1_a': { r: 'ref', ts: T } }), false);
ok('裁判報到', up(D, ref, { 't14/online/r1_a': { r: 'ref', ts: T, n: '李', t: '1' } }), true);
ok('裁判離線', up({ ...D, t14: { ...D.t14, online: { r1_a: { r: 'ref', ts: 1 } } } }, ref, { 't14/online/r1_a': null }), true);
ok('大會台報到', up(D, TMP, { [`t14/online/${TMP.uid}_a`]: { r: 'desk', ts: T, n: '甲' } }), true);
// 回饋、聯繫我們
const D3 = { ...D, fbts: {}, cts: {} };
ok('送出回饋', up(D3, anon, { 'feedback/fab12': { t: '好', ts: T, u: 'n1', p: '/' }, 'fbts/n1': T }), true);
ok('回饋編號夾帶程式碼', up(D3, anon, { 'feedback/"><b>': { t: '好', ts: T, u: 'n1' }, 'fbts/n1': T }), false);
ok('送出聯繫我們', up(D3, anon, { 'contact/cab12': { n: '甲', m: 'a@b.co', d: '你好', ts: T, u: 'n1' }, 'cts/n1': T }), true);
// 失物招領：照片公開，上傳者只有管理員看得到
ok('外人讀失物', rd(D, null, 'lost'), true);
for (const [w, a, want] of [['外人', null, false], ['裁判', ref, false], ['有期限的管理員', TMP, true]]) ok(`${w}讀失物上傳者`, rd(D, a, 'lostby'), want);
ok('管理員上傳失物', up(D, TMP, { 'lost/items/k1': { img: 'data:image/jpeg;base64,AA', t: '水壺', ts: T } }), true);
ok('記錄上傳者', up(D, TMP, { 'lostby/k1': { e: 'tmp@gmail.com', n: '甲' } }), true);
ok('冒用別人的名義', up(D, TMP, { 'lostby/k1': { e: 'nctuttc@gmail.com', n: '甲' } }), false);
ok('外人寫上傳者', up(D, CAP, { 'lostby/k1': { e: 'cap@gmail.com' } }), false);
// 管理員
ok('大會台寫入', up(D, TMP, { 't14/pub/m/x/tables': '[2]', 't14/rf/x/swap': '{}', 't14/desk/calls': '[]', 't14/pub/v': T }), true);
ok('有期限的管理員不能加管理員', up(D, TMP, { 'admins/x@y,z': { email: 'x@y.z', until: T + 1 } }), false);
ok('外人把自己加成管理員', up(D, CAP, { 'admins/cap@gmail,com': { email: 'cap@gmail.com', until: T + 9e9 } }), false);
ok('未驗證的信箱冒充主帳號', rd(D, { uid: 'q', token: { email: 'nctuttc@gmail.com', email_verified: false } }, 'admins'), false);
ok('場務負責人存在不公開的位置', up(D, ADM, { 'venue/who/a': '王', 'venue/items/a/who': null }), true);
ok('隊伍聯絡人送點單', up(D, CAP, { 't14/olu/x/K': '{"lu":[]}' }), true);
ok('外人送點單', up(D, user('zz@gmail.com'), { 't14/olu/x/K': '{}' }), false);
console.log(`${n - bad}/${n} 通過`); process.exit(bad ? 1 : 0);
