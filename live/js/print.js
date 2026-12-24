// 列印用的新視窗載入這支：data-auto 是幾毫秒後自動叫出列印；有「列印」按鈕的按了再印
const wait = document.currentScript.dataset.auto;
if (wait) addEventListener('load', () => (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => setTimeout(() => print(), Number(wait))));
document.addEventListener('click', ev => { if (ev.target.closest('.pbtn')) print(); });
