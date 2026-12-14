// 最新消息的內文格式（和交接一樣好寫）：
// 「### 」小標、「- 」一點、前面空兩格的「- 」細項、空一行分段、**粗體**、[文字](網址)、{{img:代號}} 圖片、{{results:第十三屆}} 該屆成績
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** 一行文字裡的粗體、連結、圖片 */
function inline(s, ctx) {
  return esc(s)
    .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>')
    .replace(/\{\{img:([^}]+)\}\}/g, (all, k) => { const src = (ctx.img || {})[k]; return src ? `<img class="nimg" src="${src}" alt="" loading="lazy">` : ''; });
}

/** 內文轉 HTML；ctx.img：圖片代號對照，ctx.results(edition)：回傳該屆成績的 HTML */
export function mdHtml(text, ctx = {}) {
  const out = []; let list = null, para = [];
  const flushP = () => { if (para.length) { out.push(`<p>${para.join('<br>')}</p>`); para = []; } };
  const flushL = () => { if (list) { out.push(`<ul>${list.map(x => `<li>${x.t}${x.sub.length ? `<ul>${x.sub.map(y => `<li>${y}</li>`).join('')}</ul>` : ''}</li>`).join('')}</ul>`); list = null; } };
  for (const raw of String(text || '').split('\n')) {
    const line = raw.replace(/\s+$/, '');
    if (!line.trim()) { flushP(); flushL(); continue; }
    const r = line.trim().match(/^\{\{results:([^}]+)\}\}$/);
    if (r) { flushP(); flushL(); out.push(ctx.results ? ctx.results(r[1]) : ''); continue; }
    if (line.startsWith('### ')) { flushP(); flushL(); out.push(`<h3>${inline(line.slice(4), ctx)}</h3>`); continue; }
    const m = line.match(/^(\s*)[-*]\s+(.*)$/);
    if (m) {
      flushP();
      if (m[1].length >= 2 && list && list.length) list[list.length - 1].sub.push(inline(m[2], ctx));
      else (list = list || []).push({ t: inline(m[2], ctx), sub: [] });
      continue;
    }
    // 整行只有一個連結：做成連結按鈕，和內文區隔
    const lk = line.trim().match(/^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/);
    if (lk) { flushP(); flushL(); out.push(`<p class="nlinkp"><a class="nlinkb" href="${esc(lk[2])}" target="_blank" rel="noopener">${esc(lk[1])}<span aria-hidden="true">›</span></a></p>`); continue; }
    flushL(); para.push(inline(line.trim(), ctx));
  }
  flushP(); flushL();
  return out.join('');
}
/** 摘要：拿掉格式記號，留前 n 個字 */
export const plain = (text, n = 80) => String(text || '').replace(/\{\{[^}]+\}\}/g, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/\*\*|^#+\s|^\s*-\s/gm, '').replace(/\s+/g, ' ').trim().slice(0, n);
/** 第一張圖的代號（當作封面） */
export const firstImg = text => { const m = String(text || '').match(/\{\{img:([^}]+)\}\}/); return m ? m[1] : ''; };
