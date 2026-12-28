// 產生 Word 檔（.docx）的小工具：段落、編號條文、表格、圖片、目錄、頁碼。字型一律標楷體。
export const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '');
const FONT = '<w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:eastAsia="標楷體" w:cs="Times New Roman"/>';
/** 還沒填的欄位：文件裡以黃底底線標出 */
export const BLANK = '\u0001';

/** 一段文字；o：{ sz 半點字級, b 粗體, color, hl 黃底 } */
export function run(text, o = {}) {
  const pr = hl => `<w:rPr>${FONT}${o.b ? '<w:b/><w:bCs/>' : ''}${o.color ? `<w:color w:val="${o.color}"/>` : ''}<w:sz w:val="${o.sz || 24}"/><w:szCs w:val="${o.sz || 24}"/>${hl ? '<w:highlight w:val="yellow"/>' : ''}</w:rPr>`;
  return String(text ?? '').split(BLANK).map((t, i) => (i ? `<w:r>${pr(true)}<w:t>＿＿＿＿</w:t></w:r>` : '') + (t ? `<w:r>${pr(false)}<w:t xml:space="preserve">${esc(t)}</w:t></w:r>` : '')).join('');
}
/** 段落；o：{ jc, before, after, line, left, hang, pb 前面換頁, style, keep, tabs, bm 書籤 } */
let bmId = 0;
export function para(inner, o = {}) {
  const ppr = [o.style ? `<w:pStyle w:val="${o.style}"/>` : '', o.keep ? '<w:keepNext/>' : '', o.pb ? '<w:pageBreakBefore/>' : '', o.tabs || '',
    `<w:spacing w:before="${o.before || 0}" w:after="${o.after || 0}"${o.line ? ` w:line="${o.line}" w:lineRule="${o.exact ? 'exact' : 'auto'}"` : ''}/>`,
    o.left || o.hang ? `<w:ind w:left="${o.left || 0}"${o.hang ? ` w:hanging="${o.hang}"` : ''}/>` : '', o.jc ? `<w:jc w:val="${o.jc}"/>` : ''].join('');
  const id = o.bm ? ++bmId : 0;
  return `<w:p><w:pPr>${ppr}</w:pPr>${o.bm ? `<w:bookmarkStart w:id="${id}" w:name="${o.bm}"/>` : ''}${typeof inner === 'string' && inner.startsWith('<') ? inner : inner ? run(inner, o) : ''}${o.bm ? `<w:bookmarkEnd w:id="${id}"/>` : ''}</w:p>`;
}
const fld = (code, shown, sz) => `<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> ${code} </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r>${run(shown, { sz })}<w:r><w:fldChar w:fldCharType="end"/></w:r>`;
/** 目錄一行：標題……頁碼（頁碼連到書籤，在 Word 裡可以更新） */
export const tocLine = (title, bm, page, o = {}) => para(`${run(title, o)}<w:r><w:tab/></w:r>${fld(`PAGEREF ${bm} \\h`, String(page), o.sz)}`,
  { left: o.left, after: o.after ?? 120, tabs: `<w:tabs><w:tab w:val="right" w:leader="dot" w:pos="${o.pos || 9060}"/></w:tabs>` });

const CN = ['〇', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
const cn = n => (n < 10 ? CN[n] : n < 20 ? `十${n % 10 ? CN[n % 10] : ''}` : `${CN[Math.floor(n / 10)]}十${n % 10 ? CN[n % 10] : ''}`);
/**
 * 條文：[[層級, 文字]…]，編號自動產生，刪一條後面會自動往前補。
 * 層級 1「一、」 2「（一）」 3「1、」 4「（1）」 0 沒有編號、縮排在上一個第 1 層之下
 */
export function clauses(list, sz = 24) {
  const c = [0, 0, 0, 0, 0], em = sz * 10; // 一個全形字的寬度（twips）
  return list.map(([lv, t]) => {
    if (!lv) return para(run(t, { sz }), { left: em * 3, line: 320, exact: true, after: 20 });
    c[lv]++; for (let i = lv + 1; i < 5; i++) c[i] = 0;
    const no = lv === 1 ? `${cn(c[1])}、` : lv === 2 ? `（${cn(c[2])}）` : lv === 3 ? `${c[3]}、` : `（${c[4]}）`;
    // 縮排比編號寬一點點，定位點才會落在編號後面那一格
    const w = 40 + (lv === 1 ? em * (c[1] > 10 ? 3 : 2) : lv === 3 ? em * 1.5 : lv === 2 ? em * 3 : em * (c[4] > 9 ? 3 : 2.5)), at = [0, 0, em, em * 3, em * 4.5][lv];
    return para(`${run(no, { sz })}<w:r><w:tab/></w:r>${run(t, { sz })}`, { left: at + w, hang: w, line: 320, exact: true, after: lv === 1 ? 30 : 10, before: lv === 1 ? 50 : 0, tabs: `<w:tabs><w:tab w:val="left" w:pos="${at + w}"/></w:tabs>` });
  }).join('');
}

/** 表格；cols 欄寬；rows [[格…]]，格是文字或 { t, span, vm: 'restart'|'cont', jc, b, fill, sz, diag }；o：{ h 列高, sz, border, head } */
export function table(cols, rows, o = {}) {
  const line = o.border === false ? 'w:val="nil"' : `w:val="single" w:sz="${o.border || 6}" w:space="0" w:color="000000"`;
  const trs = rows.map((r, ri) => {
    let at = 0;
    const tcs = r.map(x => {
      const c = x && typeof x === 'object' ? x : { t: x }, sp = c.span || 1, w = cols.slice(at, at + sp).reduce((a, b) => a + b, 0); at += sp;
      const sz = c.sz || o.sz || 22, head = o.head && ri < o.head;
      return `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/>${sp > 1 ? `<w:gridSpan w:val="${sp}"/>` : ''}${c.vm ? `<w:vMerge${c.vm === 'restart' ? ' w:val="restart"' : ''}/>` : ''}${c.diag ? '<w:tcBorders><w:tl2br w:val="single" w:sz="4" w:space="0" w:color="000000"/></w:tcBorders>' : ''}${c.fill || head ? `<w:shd w:val="clear" w:color="auto" w:fill="${c.fill || 'E9EFF8'}"/>` : ''}<w:vAlign w:val="center"/></w:tcPr>${String(c.t ?? '').split('\n').map(t => para(run(t, { sz, b: c.b || head }), { jc: c.jc || o.jc || 'center' })).join('')}</w:tc>`;
    }).join('');
    return `<w:tr><w:trPr><w:cantSplit/>${o.h ? `<w:trHeight w:val="${o.h}"/>` : ''}${o.head && ri < o.head ? '<w:tblHeader/>' : ''}</w:trPr>${tcs}</w:tr>`;
  }).join('');
  return `<w:tbl><w:tblPr><w:tblW w:w="${cols.reduce((a, b) => a + b, 0)}" w:type="dxa"/><w:jc w:val="center"/><w:tblBorders>${['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(k => `<w:${k} ${line}/>`).join('')}</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="60" w:type="dxa"/><w:right w:w="60" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${cols.map(w => `<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>${trs}</w:tbl>`;
}

const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"';
const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';

/** 文件：img(blob, 寬 mm, 高 mm) 回傳圖片的段落內容；save(body) 回傳 .docx 的 Blob */
export function book({ header = '', title = '' } = {}) {
  const media = [];
  return {
    img(blob, w, h, alt = '') {
      const n = media.push(blob), cx = Math.round(w * 36000), cy = Math.round(h * 36000);
      return `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${n}" name="圖${n}" descr="${esc(alt)}"/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${n}" name="圖${n}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rIdM${n}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;
    },
    async save(body) {
      const zip = new globalThis.JSZip();
      const over = (p, t) => `<Override PartName="/word/${p}.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.${t}+xml"/>`;
      zip.file('[Content_Types].xml', `${XML}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/>${over('document', 'document.main')}${over('styles', 'styles')}${over('settings', 'settings')}${over('header1', 'header')}${over('footer1', 'footer')}<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`);
      zip.file('_rels/.rels', `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`);
      zip.file('docProps/core.xml', `${XML}<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${esc(title)}</dc:title></cp:coreProperties>`);
      const rel = (id, t, target) => `<Relationship Id="${id}" Type="${REL}/${t}" Target="${target}"/>`;
      zip.file('word/_rels/document.xml.rels', `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rel('rId1', 'styles', 'styles.xml')}${rel('rId2', 'settings', 'settings.xml')}${rel('rId3', 'header', 'header1.xml')}${rel('rId4', 'footer', 'footer1.xml')}${media.map((_, i) => rel(`rIdM${i + 1}`, 'image', `media/${i + 1}.png`)).join('')}</Relationships>`);
      media.forEach((b, i) => zip.file(`word/media/${i + 1}.png`, b));
      zip.file('word/settings.xml', `${XML}<w:settings ${NS}><w:updateFields w:val="true"/><w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat></w:settings>`);
      zip.file('word/styles.xml', `${XML}<w:styles ${NS}><w:docDefaults><w:rPrDefault><w:rPr>${FONT}<w:sz w:val="24"/><w:szCs w:val="24"/><w:lang w:val="en-US" w:eastAsia="zh-TW"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style><w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:outlineLvl w:val="0"/></w:pPr></w:style><w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:outlineLvl w:val="1"/></w:pPr></w:style></w:styles>`);
      zip.file('word/header1.xml', `${XML}<w:hdr ${NS}>${para(header ? run(header, { sz: 20 }) : '', { jc: 'right' })}</w:hdr>`);
      zip.file('word/footer1.xml', `${XML}<w:ftr ${NS}>${para(fld('PAGE', '1', 20), { jc: 'center' })}</w:ftr>`);
      // titlePg：封面不印頁首與頁碼
      zip.file('word/document.xml', `${XML}<w:document ${NS}><w:body>${body}<w:sectPr><w:headerReference w:type="default" r:id="rId3"/><w:footerReference w:type="default" r:id="rId4"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1300" w:right="1418" w:bottom="1134" w:left="1418" w:header="600" w:footer="500" w:gutter="0"/>${title.endsWith('競賽規程') ? '' : '<w:titlePg/>'}</w:sectPr></w:body></w:document>`);
      return zip.generateAsync({ type: 'blob', compression: 'DEFLATE', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
    },
  };
}
