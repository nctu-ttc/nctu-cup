# 外部程式庫

從 npm 官方套件取出的原始檔，放在自己的網站上載入，不從外部 CDN 下載（避免 CDN 被竄改時影響已登入的管理頁）。
只移除了檔尾指向 .map 的註解，其餘未修改。升級時從 npm 重新取出並更新檔名裡的版本。

| 檔案 | 套件 | 授權 | 使用頁面 |
|---|---|---|---|
| exceljs-4.4.0.min.js | exceljs@4.4.0 dist/exceljs.min.js | MIT | 抽籤系統、大會台、報名管理 |
| jszip-3.10.1.min.js | jszip@3.10.1 dist/jszip.min.js | MIT 或 GPLv3 | 抽籤系統、大會台、簽到處、功能總覽 |
| html2canvas-1.4.1.min.js | html2canvas@1.4.1 dist/html2canvas.min.js | MIT | 抽籤系統 |
| jspdf-2.5.1.umd.min.js | jspdf@2.5.1 dist/jspdf.umd.min.js | MIT | 抽籤系統 |
| marked-12.0.2.min.js | marked@12.0.2 marked.min.js | MIT | 功能總覽 |
| qrcode-generator-1.4.4.js | qrcode-generator@1.4.4 qrcode.js | MIT | 管理首頁、文件 |
| three-0.160.0/ | three@0.160.0 build/three.module.js、examples/jsm/controls/OrbitControls.js | MIT | 場佈地圖 |
