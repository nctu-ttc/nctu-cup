// 場務時間軸與物品分配的預設內容（第十三屆的備註整理）。
// 場務管理頁可以改，改過的存在資料庫 venue/flow，場佈地圖會顯示資料庫的版本。
// 寫法：「## 」是大段落（一欄），「### 」是小標，「- 」是一點，前面空兩格的「- 」是細項，**文字** 是粗體。
export const FLOW = `## 事前準備
### 物品
- 依物品分配，負責人在日期前準備好
- 教練會借的東西，總召或場務要先提醒教練，日期接近時再確認一次
### 文件
- 場佈前確認所有文件：各組籤表、時間表

## 前一天場佈
### 集合與分工
- 20:30 體育館集合
- 到了先叫所有人在走廊裝圍布架
- 裝得差不多之後分工
  - 男生：推桌子、搬裁判椅
  - 女生：圍圍布、記分板（記得跟教練拿橡皮筋）、網子
### 順序
- 先組圍布
- 桌子跟裁判椅進球場抓距離，桌子先不放下來
- 排圍布，不要交叉
- 裝網子、放並檢查計分板
- 調整桌腳、檢查網高、貼桌號、放踩水盤、貼賽程跟 QR code
### 大會台
- 所有桌子搬完，就可以開始鋪大會台後方的地墊
- 大會桌跟藍色珍珠椅都在體育館
- 5 張桌子併成一長排：醫護、紀錄組、大會、報到
- 裁判休息區：體育館 10 張綠色長板凳全部搬過來
- 音響左右各一個
### 擺放
- 裁判椅面向大會台，放在球桌北側
- 踩水盤放在裁判椅後方，擦桌子抹布每桌一條
- 桌次紙貼在球桌側邊，沿桌面往下直貼，在網子右邊，球桌兩側都要
- 紅布條：二樓看台中央欄杆，面對大會台右邊
- 中間走道約一片圍布寬
### 要貼的文件
- 全部用無痕膠帶
- A 陽明交大休息區：二樓看台，用四片圍布隔出來
- B 男廁、女廁、飲水機、製冰機：一樓牆上看得到的地方
- C 桌次 1-24
- D 賽程圖：面對大會台左邊、靠近大會台的一樓牆，容易閱讀的高度
- E 一樓請勿飲食，用餐請至二樓看台區
- F 即時賽程 QR code：二樓看台、廁所門口、樓梯，離賽程圖遠一點
- G 大會台、報到處、紀錄組、失物招領、醫藥站：大會台前
### 收尾
- 做完之後再去做企劃書分配到的工作
- 桌子調整好位置後，請所有隊員幫忙調整網子高度與桌子的傾斜

## 交大盃當天
### 開賽前
- 派人去聽麥克風聲音：一樓左、一樓右、座位區最遠處各一人
- 踩水盤加水
### 停止練習後
- 派人整理場地：稍微整理圍布、撿球、撿垃圾、失物招領
### 第一天結束
- 叫「所有人」收垃圾，集中到一樓男廁自動門外的垃圾集中區
- 整理所有座位區的垃圾、球場上的小垃圾與失物招領

## 結束場復
### 比賽中先收
- 社團四強：收一排，加另外兩排後面三桌，留十桌
- 社團冠亞：留中間五桌
- 紅布條等社團冠亞時再拆下來
### 收場順序
- 一樣先收桌子、圍布，再去做企劃書上的事
- 捲地墊、搬長椅、圍布五個一組
- 撿垃圾：所有人要一起撿，教練很在意
### 全部結束後
- 找人把踩水盤搬回隊窩，踩水布問教練要不要丟
- 擦桌子的抹布、夾板、紅布條、關東旗也搬回隊窩
- 音響組把音響搬回器材室
- 垃圾集中丟到一樓男廁自動門外的垃圾集中區`;

/** 物品分配範本（沒有負責人，負責人在場務管理頁填） */
export const ITEMS = [
  { t: '夾板 26 個：1-24 桌加大會 2 個', st: 'prep', when: '場佈前', note: '在隊窩鐵架上，桌上的夾板不會用到' },
  { t: '音響', st: 'prep,down', when: '比賽前一天 15:30，找教練一起', coach: true, note: '教練負責跟體育室借、還\n需搬運，盡量找力氣大的男生\n要學會架設和操作' },
  { t: '貼桌次數字 1-24、醫護站、報到處', st: 'setup', when: '比賽前一天場佈時', note: '注意貼桌子的方向，右手側身位\n用無痕膠帶黏貼\n桌次表裁窄成正方形' },
  { t: '借醫護箱', st: 'prep', when: '', coach: true, note: '教練跟體育室借、還' },
  { t: '紅布條', st: 'setup,down', when: '場佈、場復', note: '場佈帶去掛\n結束拿下來放隊窩文具櫃最下層' },
  { t: '踩水抹布、踩水盤 24 個、擦桌子抹布 24 條', st: 'setup,down', when: '場佈、場復', note: '抹布已放在隊窩鐵架上\n踩水盤場佈帶去\n場復時帶回來，踩水和擦桌子的抹布分開收好' },
  { t: '借大會桌、椅、旗插、旗桿', st: 'prep,setup,day', when: '去體育室拿', coach: true, note: '男生負責\n場佈時架好旗子\n兩天比賽早上拿去門口擺，比完收回旗面歸位\n桌子 4-5 張，椅子至少 8 張\n旗面在隊窩文具櫃底層' },
  { t: '貼、撕牆上賽程', st: 'setup,down', when: '場佈前', note: '場佈前確認所有文件：各組籤表、時間表\n用無痕膠帶貼在面對大會台左邊的牆\n比賽後拍照完撕下丟掉' },
  { t: '資料裝袋與大會用品準備', st: 'prep', who: '女隊所有人', when: '比賽前一晚 20:30 隊窩集合', note: '資料按照分工組別裝袋、裝箱\n大會台用品清點，布置到大會桌上\n獎盃、獎牌' },
  { t: '比賽前一晚場佈', st: 'setup', who: '男女隊所有人', when: '比賽前一晚 20:30 體育館集合', note: '圍布、桌子、大會桌椅、裁判椅、記分板\n男生負責圍布、球桌、大會桌椅，女生負責裁判椅跟記分板' },
  { t: '設置垃圾袋', st: 'setup,down', when: '場佈、場復', note: '垃圾袋在球館無障礙廁所' },
];

/** 四個階段：時間軸的節點 */
export const STAGES = [['prep', '事前準備', '前一週'], ['setup', '前一天場佈', '前一天 20:30'], ['day', '交大盃當天', '比賽兩天'], ['down', '結束場復', '最後一場後']];
/** 物品屬於哪些階段；舊資料沒有勾選時，從「時間」猜 */
export function stagesOf(x) {
  if (x.st) return x.st.split(',').filter(Boolean);
  const w = String(x.when || ''), out = [];
  if (/前一晚|場佈前|前一天|借/.test(w) || !w) out.push('prep');
  if (/場佈/.test(w) && !/場佈前/.test(w)) out.push('setup');
  if (/場復/.test(w)) out.push('down');
  return out.length ? out : ['prep'];
}
/** 細流的大段落對到哪個階段（看標題） */
export function stageOfTitle(t, i) {
  if (/事前|準備/.test(t)) return 'prep';
  if (/場復|結束/.test(t)) return 'down';
  if (/當天/.test(t)) return 'day';
  if (/場佈/.test(t)) return 'setup';
  return (STAGES[i] || STAGES[0])[0];
}
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/** 把細流文字切成大段落：[{ t: 標題, h: 內容 HTML }] */
export function flowCols(text) {
  const cols = []; let col = null, list = null;
  const close = () => { if (list) { col.h += `<ul>${list.map(x => `<li>${x.t}${x.sub.length ? `<ul class="sub">${x.sub.map(y => `<li>${y}</li>`).join('')}</ul>` : ''}</li>`).join('')}</ul>`; list = null; } };
  for (const raw of String(text || '').split('\n')) {
    const line = raw.replace(/\s+$/, ''); if (!line.trim()) continue;
    if (line.startsWith('## ')) { if (col) close(); col = { t: line.slice(3).trim(), h: '' }; cols.push(col); continue; }
    if (!col) { col = { t: '', h: '' }; cols.push(col); }
    if (line.startsWith('### ')) { close(); col.h += `<h4>${esc(line.slice(4).trim())}</h4>`; continue; }
    const m = line.match(/^(\s*)[-*]\s*(.*)$/), txt = esc(m ? m[2] : line.trim()).replace(/^([A-Z]) /, '<span class="k">$1</span>').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
    if (m && m[1].length >= 2 && list && list.length) { list[list.length - 1].sub.push(txt); continue; }
    (list = list || []).push({ t: txt, sub: [] });
  }
  if (col) close();
  return cols;
}
/** 細流整份轉成欄位 HTML（場務管理預覽用） */
export const flowHtml = text => `<div class="vflow">${flowCols(text).map(c => `<div>${c.t ? `<h3>${esc(c.t)}</h3>` : ''}${c.h}</div>`).join('')}</div>`;
export { esc };
