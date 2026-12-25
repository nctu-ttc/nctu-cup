# 交大盃系統

交大盃全國大專校院桌球錦標賽的官方網站與賽事系統，從報名、抽籤、比賽當天到賽後公告與交接都在這裡。

網站：https://nctu-ttc.tw

## 頁面

公開頁：

| 頁面 | 資料夾 |
|---|---|
| 首頁、公告、歷屆成績、常見問題、交通與住宿、失物招領 | `index.html`、`news/`、`records/`、`faq/`、`info/`、`lost/`，程式在 `site/` |
| 報名 | `reg/` |
| 即時賽程、線上點單 | `live/index.html`、`live/lineup.html` |

工作人員頁：

| 頁面 | 資料夾 |
|---|---|
| 管理首頁 | `admin/`，程式在 `portal/` |
| 報名管理 | `reg/admin.html` |
| 抽籤系統 | `draw/`，程式在 `js/`、`css/` |
| 大會台、簽到處、裁判紀錄區 | `live/desk.html`、`live/checkin.html`、`live/ref.html` |
| 場佈地圖與場務管理 | `venue/` |
| 文件、交接、功能總覽 | `docs/`、`handover/`、`guide/` |

`live/desk-old.html` 是大會台改版前的備份，不再更新。

## 架構

- 純靜態網頁，沒有建置步驟，推到 `main` 後由 GitHub Pages 自動發布。網域設定在 `CNAME`。
- 資料存在 Firebase Realtime Database（專案 `nctu-ttc`，免費方案），用 Google 帳號登入。連線設定在 `live/js/config.js`，這些設定本來就會公開，權限由資料庫規則控管。
- 資料庫規則在 `live/database.rules.json`。修改後要到 Firebase 主控台貼上並發布才會生效，只推到 GitHub 沒有用。
- 目前是第幾屆存在資料庫，換屆用管理首頁的「封存與換屆」，不用改程式。
- 第三方套件放在 `vendor/`，版本與來源見 `vendor/README.md`。

## 個人資料

這個 repo 是公開的。**報名資料、名單、信箱一律不能放進來**，`.gitignore` 已排除 csv、xlsx、json。抽籤系統的資料只存在使用者的瀏覽器；報名與比賽資料存在 Firebase。

## 本機預覽

```
python3 -m http.server
```

打開 http://localhost:8000 。比賽當天的頁面在網址加 `?local`，報名頁加 `?demo`，會改用瀏覽器裡的示範資料，不會動到正式資料庫。

抽籤規則見 `docs/spec.md`；`tests/` 與 `reg/test/` 是測試，需要的測試資料不在 repo 內。

## 交接

操作方式與注意事項在網站的「功能總覽」（管理員登入後可看）。接手的人需要：

- 這個 repo 的管理權限
- Firebase 專案 `nctu-ttc` 的權限
- 網域 `nctu-ttc.tw` 的管理帳號
- 交大盃的 Google 帳號（寄信通知與自動備份的 Apps Script 也在裡面）

## 授權

程式碼以 MIT License 授權，見 `LICENSE`。

猛將資料庫中的選手成績（`js/strongdata.js` 與共用試算表）整理自各賽事公開成績，不在 MIT 授權範圍內，權利屬於原賽事單位。
