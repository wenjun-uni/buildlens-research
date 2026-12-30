export type ExportDoc = {
  title: string
  subtitle: string
  created: string
  sections: { title: string; lines: string[]; refs?: number[] }[]
  sources: { name: string; url: string; source: string; desc: string }[]
}
const pad = (n: number) => String(n).padStart(2, '0')
const esc = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&apos;',
      })[c]!,
  )
const web = (s: string) => {
  try {
    const u = new URL(s)
    if (
      /^https?:$/.test(u.protocol) &&
      !u.username &&
      !u.password &&
      !/[\s\\<>]/u.test(s)
    )
      return u.href
  } catch {}
  return ''
}
function clean(s: string) {
  if (typeof s !== 'string') throw Error('报告格式错误')
  return s
    .replace(/[\uD800-\uDFFF]/gu, '�')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\uFFFE\uFFFF]/g, '')
    .replace(/\r\n?/g, '\n')
}
// Rebuild the object. Never include access settings, prompts, or other app state.
export function reportData(d: ExportDoc): ExportDoc {
  if (
    !d ||
    !Array.isArray(d.sections) ||
    !Array.isArray(d.sources) ||
    d.sections.length > 300 ||
    d.sources.length > 500
  )
    throw Error('文档结构无效或过大')
  const sources = d.sources.map((s) => ({
    name: clean(s.name),
    source: clean(s.source),
    url: web(clean(s.url)),
    desc: clean(s.desc),
  }))
  const sections = d.sections.map((s) => ({
    title: clean(s.title),
    lines: s.lines.map(clean),
    ...(s.refs
      ? {
          refs: [
            ...new Set(
              s.refs.filter(
                (i) => Number.isSafeInteger(i) && i >= 1 && i <= sources.length,
              ),
            ),
          ],
        }
      : {}),
  }))
  return {
    title: clean(d.title) || 'BuildLens 研究报告',
    subtitle: clean(d.subtitle),
    created: clean(d.created),
    sections,
    sources,
  }
}
const meta = (d: ExportDoc) =>
  [d.created, d.sections.length + ' 个章节', d.sources.length + ' 条来源'].join(
    '    /    ',
  )
const link = (s: string, t: string) =>
  s
    ? `<a href="${esc(s)}" target="_blank" rel="noopener noreferrer">${esc(t)}</a>`
    : esc(t)
const line = (s: string) => esc(s).replace(/\n/g, '<br>')
// Text and source numbers are separate inputs. Never interpret HTML, Markdown
// or URLs in a generated sentence. Only the supplied register can create links.
export function citationParts(text: string, allowed: number[] = []) {
  return text
    .split(/([\[【](?:S|来源|参考|资料)?\d{1,3}[\]】])/gi)
    .map((part, i) => {
      const n = i % 2 ? Number(part.match(/\d+/)?.[0]) : 0
      return { text: part, n: n > 0 && allowed.includes(n) ? n : 0 }
    })
}
function inline(
  d: ExportDoc,
  section: ExportDoc['sections'][number],
  value: string,
  render: (text: string, url?: string) => string,
) {
  return citationParts(value, section.refs)
    .map(({ text, n }) => render(text, n ? d.sources[n - 1]?.url : undefined))
    .join('')
}
export function reportHtml(d: ExportDoc) {
  const body = (t: string, url?: string) => (url ? link(url, t) : line(t))
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
 <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; form-action 'none'; base-uri 'none'">
 <meta name="referrer" content="no-referrer"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(d.title)}</title>
 <style>
 *{box-sizing:border-box}body{margin:0;background:#f3f6fc;color:#192946;font:16px/1.8 -apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif;overflow-wrap:anywhere}
 main{max-width:880px;margin:30px auto;padding:clamp(24px,7vw,76px);background:white}
 header{border-top:4px solid #2c56e6;padding-top:18px;padding-bottom:18px}
 .mark{color:#2c56e6;font-weight:750;letter-spacing:.04em;font-size:17px}.mark b{letter-spacing:.17em;font-size:11px;color:#5e6f89;margin-left:12px}
 h1{font-size:clamp(26px,4vw,36px);margin:23px 0 12px;line-height:1.35;letter-spacing:-.02em}
 header p{font-size:17px;color:#475974;margin:8px 0 14px}
 small{color:#5c6f8e;font-size:13px;white-space:pre-wrap}
 h2{border-top:1px solid #d9e1ef;padding-top:18px;color:#142747;margin:16px 0 12px;font-size:20px;line-height:1.45}
 h2 i,article i{color:#2c56e6;font:600 .86em/1.5 ui-monospace,monospace;margin-right:12px}
 p{margin:8px 0;orphans:2;widows:2}a{color:#224ccf;text-underline-offset:3px}
 .refs{font-size:13px;color:#586c89;margin:10px 0 18px}.refs a{margin-right:10px}
 article{margin:16px 0;padding-left:16px;border-left:3px solid #d3dffd;break-inside:avoid}
 article p{font-size:14px;line-height:1.65;margin:4px 0}article small{margin-left:10px}article div{font-size:12px;line-height:1.5}
 h2,h1,.mark{break-after:avoid}header{break-inside:avoid}
 @media print{body{background:white;font-size:11pt;line-height:1.72;-webkit-print-color-adjust:exact}main{max-width:none;padding:0;margin:0}h1{font-size:23pt}h2{font-size:14pt}header p{font-size:12pt}article{margin:12px 0}.refs{break-before:avoid}}
 </style></head><body><main>
 <header><div class="mark">BuildLens <b>研究报告</b></div><h1>${line(d.title)}</h1><p>${line(d.subtitle)}</p><small>${esc(meta(d))}</small></header>
 ${d.sections.map((s, i) => `<section><h2><i>${pad(i + 1)}</i>${line(s.title)}</h2>${s.lines.map((t) => '<p>' + inline(d, s, t, body) + '</p>').join('')}${s.refs?.length ? '<div class="refs">参考来源　' + s.refs.map((n) => link(d.sources[n - 1].url, '[' + n + ']')).join(' ') + '</div>' : ''}</section>`).join('')}
 ${d.sources.length ? '<h2>资料来源</h2>' : ''}
 ${d.sources.map((s, i) => `<article><i>[${i + 1}]</i><strong>${link(s.url, s.name)}</strong><small>${esc(s.source)}</small><p>${line(s.desc)}</p><div>${link(s.url, s.url)}</div></article>`).join('')}
 </main></body></html>`
}
function plain(d: ExportDoc, md: boolean) {
  const text = (s: string) =>
    md ? s.replace(/[\\\x60*_[\]{}<>#+!|~]/g, '\\$&').replace(/\n/g, '  \n') : s
  const a = (url: string, label: string) =>
    md && url ? '[' + text(label) + '](<' + url + '>)' : text(label)
  return (
    [
      (md ? '# ' : '') + text(d.title),
      text(d.subtitle),
      'BuildLens   /   ' + text(meta(d)),
      ...d.sections.map((s, i) =>
        [
          (md ? '## ' : '') + pad(i + 1) + '  ' + text(s.title),
          ...s.lines.map((t) =>
            inline(d, s, t, (part, url) => (url ? a(url, part) : text(part))),
          ),
          ...(s.refs?.length
            ? [
                '参考来源　' +
                  s.refs
                    .map((n) => a(d.sources[n - 1].url, '[' + n + ']'))
                    .join('  '),
              ]
            : []),
        ].join('\n\n'),
      ),
      ...(d.sources.length ? [(md ? '## ' : '') + '资料来源'] : []),
      ...d.sources.map(
        (s, i) =>
          a(s.url, '[' + (i + 1) + '] ' + s.name) +
          ' · ' +
          text(s.source) +
          '\n\n' +
          text(s.desc) +
          (md || !s.url ? '' : '\n' + s.url),
      ),
    ].join('\n\n') + '\n'
  )
}
const enc = new TextEncoder()
const xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
const pkg = 'http://schemas.openxmlformats.org/package/2006/'
const office =
  'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
function rels(ls: [string, string, boolean?][]) {
  return (
    xml +
    '<Relationships xmlns="' +
    pkg +
    'relationships">' +
    ls
      .map(
        ([type, path, external], i) =>
          `<Relationship Id="rId${i + 1}" Type="${office}/${type}" Target="${esc(path)}"${external ? ' TargetMode="External"' : ''}/>`,
      )
      .join('') +
    '</Relationships>'
  )
}
function types(items: [string, string][]) {
  return (
    xml +
    `<Types xmlns="${pkg}content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${items.map(([p, t]) => `<Override PartName="/${p}" ContentType="application/vnd.openxmlformats-officedocument.${t}+xml"/>`).join('')}</Types>`
  )
}
// Minimal ZIP STORE for OOXML, no remote dependencies.
function zip(files: Record<string, string>) {
  const out: BlobPart[] = [],
    dir: BlobPart[] = []
  let pos = 0,
    size = 0
  const table = Uint32Array.from({ length: 256 }, (_, i) => {
    for (let n = 0; n < 8; n++) i = i & 1 ? 0xedb88320 ^ (i >>> 1) : i >>> 1
    return i
  })
  const le = (...ns: number[]) =>
    Uint8Array.from(ns.flatMap((n) => [n & 255, (n >>> 8) & 255]))
  const u = (n: number) => [n, n >>> 16]
  for (const [path, text] of Object.entries(files)) {
    const name = enc.encode(path),
      data = enc.encode(text)
    let crc = -1
    for (const b of data) crc = (crc >>> 8) ^ table[(crc ^ b) & 255]
    const common = [
      20,
      2048,
      0,
      0,
      33,
      ...u(~crc),
      ...u(data.length),
      ...u(data.length),
      name.length,
      0,
    ]
    const h = le(0x4b50, 0x0403, ...common),
      d = le(0x4b50, 0x0201, 20, ...common, 0, 0, 0, 0, 0, ...u(pos))
    out.push(h, name, data)
    dir.push(d, name)
    pos += h.length + name.length + data.length
    size += d.length + name.length
  }
  const n = Object.keys(files).length
  return [
    ...out,
    ...dir,
    le(0x4b50, 0x0605, 0, 0, n, n, ...u(size), ...u(pos), 0),
  ]
}
function docx(d: ExportDoc) {
  const links: [string, string, boolean?][] = []
  const r = (
    s: string,
    size = 22,
    color = '233552',
    bold = false,
    url = '',
  ) => {
    const raw = `<w:r><w:rPr><w:rFonts w:ascii="Calibri" w:eastAsia="Microsoft YaHei" w:hAnsi="Calibri"/>${bold ? '<w:b/>' : ''}<w:color w:val="${color}"/><w:sz w:val="${size}"/>${url ? '<w:u w:val="single"/>' : ''}</w:rPr><w:t xml:space="preserve">${esc(s).replace(/\n/g, '</w:t><w:br/><w:t xml:space="preserve">')}</w:t></w:r>`
    return url
      ? `<w:hyperlink r:id="rId${links.push(['hyperlink', url, true])}">${raw}</w:hyperlink>`
      : raw
  }
  const p = (s: string, heading = false) =>
    `<w:p><w:pPr>${heading ? '<w:keepNext/>' : ''}<w:widowControl/><w:spacing w:before="${heading ? 220 : 0}" w:after="120" w:line="355" w:lineRule="auto"/>${heading ? '<w:outlineLvl w:val="0"/>' : ''}</w:pPr>${s}</w:p>`
  const body = [
    p(r('BuildLens     /     研究报告', 24, '2C56E6', true)),
    p(r(d.title, 42, '142747', true), true),
    p(r(d.subtitle, 25, '435673')),
    p(r(meta(d), 19, '566985')),
    ...d.sections.flatMap((s, i) => [
      p(
        r(pad(i + 1) + '   ', 27, '2C56E6', true) +
          r(s.title, 30, '142747', true),
        true,
      ),
      ...s.lines.map((t) =>
        p(
          inline(d, s, t, (part, url) =>
            url ? r(part, 22, '2C56E6', true, url) : r(part),
          ),
        ),
      ),
      ...(s.refs?.length
        ? [
            p(
              r('参考来源   ', 19, '53667F') +
                s.refs
                  .map((n) =>
                    r(
                      '[' + n + ']   ',
                      20,
                      '244CCF',
                      true,
                      d.sources[n - 1].url,
                    ),
                  )
                  .join(''),
            ),
          ]
        : []),
    ]),
    ...(d.sources.length ? [p(r('资料来源', 30, '142747', true), true)] : []),
    ...d.sources.flatMap((s, i) => [
      p(
        r('[' + (i + 1) + ']   ', 22, '2C56E6', true) +
          r(s.name, 23, '244CCF', true, s.url) +
          r('   ' + s.source, 19, '566985'),
        true,
      ),
      p(r(s.desc, 21)),
      p(r(s.url, 17, '244CCF', false, s.url)),
    ]),
  ].join('')
  return zip({
    '[Content_Types].xml': types([
      ['word/document.xml', 'wordprocessingml.document.main'],
    ]),
    '_rels/.rels': rels([['officeDocument', 'word/document.xml']]),
    'word/document.xml':
      xml +
      `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="${office}"><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1200" w:right="1160" w:bottom="1200" w:left="1160" w:header="560" w:footer="560" w:gutter="0"/></w:sectPr></w:body></w:document>`,
    'word/_rels/document.xml.rels': rels(links),
  })
}
const rows = (d: ExportDoc) => [
  ['类型', '编号', '章节或来源', '内容', '引用或平台', '原文链接'],
  ['报告', '', 'BuildLens', d.title, d.created, ''],
  ['摘要', '', '', d.subtitle, '', ''],
  ...d.sections.flatMap((s, i) =>
    (s.lines.length ? s.lines : ['']).map((t) => [
      '章节',
      pad(i + 1),
      s.title,
      t,
      s.refs?.map((n) => '[' + n + ']').join(' ') || '',
      '',
    ]),
  ),
  ...d.sources.map((s, i) => [
    '来源',
    '[' + (i + 1) + ']',
    s.name,
    s.desc,
    s.source,
    s.url,
  ]),
]
function xlsx(d: ExportDoc) {
  const ns = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
  const styles =
    xml +
    `<styleSheet xmlns="${ns}"><fonts count="3">${['243652', 'FFFFFF', '244CCF'].map((c, i) => `<font>${i === 1 ? '<b/>' : i === 2 ? '<u/>' : ''}<sz val="11"/><color rgb="FF${c}"/><name val="Microsoft YaHei"/></font>`).join('')}</fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>${['172847', 'F3F6FC'].map((c) => `<fill><patternFill patternType="solid"><fgColor rgb="FF${c}"/><bgColor indexed="64"/></patternFill></fill>`).join('')}</fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="4">${[
      [0, 0],
      [1, 2],
      [0, 3],
      [2, 0],
    ]
      .map(
        ([f, b]) =>
          `<xf numFmtId="0" fontId="${f}" fillId="${b}" borderId="0" xfId="0" applyAlignment="1" applyFont="1" applyFill="1"><alignment vertical="center" wrapText="1"/></xf>`,
      )
      .join(
        '',
      )}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`
  const widths = [11, 11, 32, 74, 27, 46],
    links: [string, string, boolean?][] = [],
    refs: string[] = []
  const rowXml = rows(d)
    .map((row, i) => {
      const h = Math.max(
        ...row.map((t, j) =>
          t
            .split('\n')
            .reduce(
              (a, b) => a + 1 + Math.floor((b.length * 2) / widths[j]),
              0,
            ),
        ),
      )
      const cells = row
        .map((v, j) => {
          const pos = 'ABCDEF'[j] + (i + 1),
            url = i > 0 && j === 5 && v
          if (url)
            refs.push(
              `<hyperlink ref="${pos}" r:id="rId${links.push(['hyperlink', url, true])}"/>`,
            )
          if (v.length > 32767)
            throw Error('内容超过 Excel 单元格限制，请改用 Word 或 HTML。')
          return `<c r="${pos}" s="${i === 0 ? 1 : url ? 3 : i % 2 === 1 ? 2 : 0}" t="inlineStr"><is><t xml:space="preserve">${esc(v.replace(/_x(?=[0-9a-f]{4}_)/gi, '_x005F_x'))}</t></is></c>`
        })
        .join('')
      return `<row r="${i + 1}" ht="${Math.min(405, 12 + h * 20)}" customHeight="1">${cells}</row>`
    })
    .join('')
  const sheet =
    xml +
    `<worksheet xmlns="${ns}" xmlns:r="${office}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${rowXml}</sheetData>${refs.length ? '<hyperlinks>' + refs.join('') + '</hyperlinks>' : ''}</worksheet>`
  return zip({
    '[Content_Types].xml': types([
      ['xl/workbook.xml', 'spreadsheetml.sheet.main'],
      ['xl/worksheets/sheet1.xml', 'spreadsheetml.worksheet'],
      ['xl/styles.xml', 'spreadsheetml.styles'],
    ]),
    '_rels/.rels': rels([['officeDocument', 'xl/workbook.xml']]),
    'xl/workbook.xml':
      xml +
      `<workbook xmlns="${ns}" xmlns:r="${office}"><sheets><sheet name="研究报告" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': rels([
      ['worksheet', 'worksheets/sheet1.xml'],
      ['styles', 'styles.xml'],
    ]),
    'xl/styles.xml': styles,
    'xl/worksheets/sheet1.xml': sheet,
    'xl/worksheets/_rels/sheet1.xml.rels': rels(links),
  })
}
export async function exportDoc(doc: ExportDoc, format: string): Promise<void> {
  const d = reportData(doc)
  const officeType = 'application/vnd.openxmlformats-officedocument.'
  let blob: Blob
  switch (format) {
    case 'pdf': {
      const res = await fetch('/api/pdf', {
        method: 'POST',
        redirect: 'error',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json', 'X-BuildLens': 'atlas' },
        body: JSON.stringify(d),
        signal: AbortSignal.timeout(60000),
      })
      if (
        !res.ok ||
        !res.headers.get('content-type')?.includes('application/pdf')
      )
        throw Error(
          'PDF 生成失败，请确认本机 Chrome 可用，或导出 HTML 后打印。',
        )
      blob = await res.blob()
      break
    }
    case 'docx':
      blob = new Blob(docx(d), {
        type: officeType + 'wordprocessingml.document',
      })
      break
    case 'xlsx':
      blob = new Blob(xlsx(d), { type: officeType + 'spreadsheetml.sheet' })
      break
    case 'html':
      blob = new Blob([reportHtml(d)], { type: 'text/html;charset=utf-8' })
      break
    case 'txt':
    case 'md':
      blob = new Blob([plain(d, format === 'md')], {
        type:
          (format === 'md' ? 'text/markdown' : 'text/plain') + ';charset=utf-8',
      })
      break
    case 'json':
      blob = new Blob([JSON.stringify(d, null, 2)], {
        type: 'application/json;charset=utf-8',
      })
      break
    case 'csv':
      blob = new Blob(
        [
          '\uFEFF',
          rows(d)
            .map((row) =>
              row
                .map(
                  (s) =>
                    '"' +
                    (/^\s*[=+@-]|^[\r\n\t]/.test(s) ? "'" : '') +
                    s.replace(/"/g, '""') +
                    '"',
                )
                .join(','),
            )
            .join('\r\n'),
        ],
        { type: 'text/csv;charset=utf-8' },
      )
      break
    default:
      throw Error('未知导出格式')
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download =
    'BuildLens-' +
    d.title
      .replace(/[<>:"/\\|?*\x00-\x1f\u202a-\u202e]/g, ' ')
      .trim()
      .slice(0, 60) +
    '.' +
    format
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 60000)
}
