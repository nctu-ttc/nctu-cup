// 每場紀錄裡不公開的欄位（裁判姓名、換人、修改紀錄、未到回報）：存在 rf，不放在大家都讀得到的 pub/m。
const PRIV = new Set(['ref', 'refs', 'absent', 'swap', 'tkreq', 'reflog', 'glog', 'gb']);
/** k：欄位路徑，例如 refs、pts/0/ref */
export const isPriv = k => PRIV.has(k.split('/').pop());

/** 資料庫的一場（pub/m 的格式）拆成 [公開, 不公開] */
export function splitNode(node) {
  const a = {}, b = {};
  for (const [k, v] of Object.entries(node || {})) {
    if (k === 'pts') for (const [i, p] of Object.entries(v || {})) for (const [kk, x] of Object.entries(p || {})) { const o = PRIV.has(kk) ? b : a; o.pts = o.pts || {}; (o.pts[i] = o.pts[i] || {})[kk] = x; }
    else (PRIV.has(k) ? b : a)[k] = v;
  }
  return [a, b];
}
/** 公開與不公開的欄位合回一場；早期不公開的欄位也放在 pub/m，還沒搬走時照樣讀得到 */
export function mergeNode(a, b) {
  if (!b) return a;
  const out = { ...a, ...b, pts: { ...((a || {}).pts || {}) } };
  for (const [i, p] of Object.entries(b.pts || {})) out.pts[i] = { ...(out.pts[i] || {}), ...p };
  if (!Object.keys(out.pts).length) delete out.pts;
  return out;
}

/** 把早期放在 pub/m 的不公開欄位搬到 rf；m、rf 是資料庫現有內容，回傳要寫入的路徑（沒有要搬的回傳 null） */
export function moveOld(root, m, rf) {
  const up = {}; let n = 0;
  for (const [id, node] of Object.entries(m || {})) {
    const b = splitNode(node)[1], cur = (rf || {})[id] || {};
    const put = (path, v, has) => { up[`${root}/pub/m/${id}/${path}`] = null; if (has === undefined) up[`${root}/rf/${id}/${path}`] = v; n++; };
    for (const [k, v] of Object.entries(b)) if (k !== 'pts') put(k, v, cur[k]);
    for (const [i, p] of Object.entries(b.pts || {})) for (const [k, v] of Object.entries(p)) put(`pts/${i}/${k}`, v, ((cur.pts || {})[i] || {})[k]);
  }
  return n ? up : null;
}
