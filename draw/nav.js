// 頁首：切換系統、下拉選單
import { sysNav } from '../live/js/sysnav.js';
import '../live/js/ui.js'; // 手機版的選單鈕
document.getElementById('sysnav').outerHTML = sysNav('draw', '../');
window.dispatchEvent(new Event('resize')); // 導覽放好後再判斷要不要收進選單鈕
document.addEventListener('click', ev => { const b = ev.target.closest('[data-pm]'), m = document.querySelector('.pm'); if (b) m.classList.toggle('open'); else if (!ev.target.closest('.pmdd input')) m.classList.remove('open');
  document.querySelectorAll('details.dlm[open]').forEach(x => { if (!x.contains(ev.target) || ev.target.closest('.dlm > div button')) x.open = false; }); });
