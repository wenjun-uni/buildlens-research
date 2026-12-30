import { intent, rank, type Ask, type Item, type Ref } from './match'
import { manualIndex, manualMatches } from './manualIndex'
import { opportunityRequest } from './opportunitySchema'
import { material } from './material'
import { assemble } from './plan'

declare const __CATALOG_PACK__: string
async function unpack(): Promise<Item[]> {
  if (typeof __CATALOG_PACK__ === 'undefined' || !__CATALOG_PACK__) return []
  const bin = atob(__CATALOG_PACK__)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  const contents = new Blob([bytes])
    .stream()
    .pipeThrough(new DecompressionStream('gzip'))
  return new Response(contents).json()
}
export async function loadCatalog() {
  const [base, extended]: [Item[], Item[]] = await Promise.all([
    fetch('/catalog.json').then((r) => r.json()),
    unpack(),
  ])
  const urls = new Set(base.map((v) => v.url))
  const ids = new Set(base.map((v) => v.id))
  const unique = (v: Item) => {
    if (ids.has(v.id) || urls.has(v.url)) return false
    urls.add(v.url)
    ids.add(v.id)
    return true
  }
  return [...manualIndex.filter(unique), ...base, ...extended.filter(unique)]
}
const strings = new WeakMap<Item, string>()
export function fullText(v: Item) {
  let s = strings.get(v)
  if (!s) {
    s = [
      v.name,
      v.name === v.desc ? '' : v.desc,
      v.category,
      v.group,
      v.tags,
      v.source,
      v.batch,
      v.lesson,
      v.url,
    ]
      .join(' ')
      .toLowerCase()
    strings.set(v, s)
  }
  return s
}
export function searchTerms(q: string) {
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean)
  return (v: Item) =>
    !words.length || words.every((w) => fullText(v).includes(w))
}
export function uniqueRefs(refs: Ref[], exclude: Item[] = [], max = 6) {
  const urls = new Set(exclude.map((v) => v.url)),
    names = new Set(exclude.map((v) => v.name.toLowerCase().trim()))
  return refs
    .filter((v) => {
      const name = v.name.toLowerCase().trim()
      if (urls.has(v.url) || names.has(name)) return false
      urls.add(v.url)
      names.add(name)
      return true
    })
    .slice(0, max)
}
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const generic =
  /^(?:免费|付费|自己|客户|有人|大家|很多|时候|帮助|可能|想要|这个|一下|怎么|怎样|需要|有没有|用户|ai|online|free|app|tool|data|tools|for|how|with|from|the|and|help|best|software|product|management|solution|research)$/i
const weakTerms =
  /^(?:自动|很多|经常|担心|产品|效率|麻烦|时间|找到|不是|现在|客户|如何|推荐|我想|我在|最好|很低|使用|这个|每天|工作|不知|费用|个人|自己|找不到|公司|行业|简单|还有|可以|对于|think|have|that|this|what|where|your|about)$/
const bridges: [RegExp, RegExp, ('distinctive' | 'required')?][] = [
  [
    /爽约|放鸽子|失约|预约.{0,5}没来/,
    /爽约|放鸽子|no[- ]shows?\b|missed appointments?/i,
    'distinctive',
  ],
  [/预测|预估|订货量/, /预测|预估|估算|forecast|demand planning/i],
  [
    /换乘|地铁.{0,5}线路/,
    /换乘|transit planner|subway (?:route|map)|metro (?:route|map)|transit directions/i,
    'distinctive',
  ],
  [
    /营地|露营地|搭帐篷/,
    /营地|露营地|campgrounds?|campsites?\b(?![^.]{0,20}posts)/i,
    'distinctive',
  ],
  [
    /盗图|防盗|水印|选片/,
    /盗图|防盗|水印|选片|photo proofing|watermark|image theft/i,
    'required',
  ],
  [/收款提醒|催款|催收/, /催收|催款|payment reminder|overdue invoice/i],
  [
    /库存预警|低库存|补货提醒/,
    /补货提醒|库存预警|low.stock alert|restock alert/i,
  ],
  [/分配|负责人|谁负责|分工/, /分工|负责人|分配|assign|action items?/i],
  [/退货|退款/, /退货|退款|refund|product return|return management/i],
  [/去重|重复记录/, /去重|重复记录|deduplica|remove duplicates?/i],
  [/字幕|听写/, /字幕|听写|subtitles?|captions?|dictation/i],
  [/排班|换班/, /排班|换班|shift schedul|staff schedul/i],
  [/识别|辨认/, /识别|辨认|detection|recogni[st]|identif/i],
  [/跟踪|追踪/, /跟踪|追踪|tracking|tracing/i],
]
// Search the entire collection, including personal clips, on-device. Build the
// expensive intent scorer's shortlist only from original title/abstract hits.
export function compareLibrary(
  x: Ask,
  rows: Item[],
  terms: string[] = [],
): Ref[] {
  const t = intent(x)
  const supplemental = bridges.filter(([query]) => query.test(t.query))
  const keys = [
    ...new Set(
      [...t.tokens, ...t.anchors, ...t.topics.flatMap((g) => g.terms), ...terms]
        .map((w) => w.trim().toLowerCase())
        .filter((w) => w.length >= 2 && w.length < 90 && !generic.test(w)),
    ),
  ]
  const pattern = keys.length
    ? new RegExp(keys.map(escape).join('|'), 'i')
    : undefined
  const pool: Item[] = [],
    extras: { v: Item; hits: string[]; score: number }[] = []
  const specific = terms
    .filter(
      (w) => /[一-龥]{4,}|[a-z]{3,}[ -][a-z]{3,}/i.test(w) && w.length <= 88,
    )
    .map((w) => w.toLowerCase())
  const cross = t.topics.map((g) =>
    g.terms
      .filter((w) => !generic.test(w))
      .map(
        (w) =>
          new RegExp(
            /^[a-z]/.test(w)
              ? '\\b' + escape(w).replace(/[ -]/g, '[ -]?') + 's?\\b'
              : escape(w),
            'i',
          ),
      ),
  )
  const base = manualMatches(x.pain)
  const weight = new Map<string, number>()
  for (const v of rows) {
    const s = (v.name === v.desc ? v.name : v.name + ' ' + v.desc).replace(
      /(?:去除|移除|删除|没有|不加|无|去)(?:图片|照片)?水印|\b(?:without|remove|no) watermarks?\b/gi,
      '',
    )
    if (
      t.guard &&
      (!t.guard.domain.test(s) ||
        !t.guard.task.test(s) ||
        t.guard.exclude?.test(s))
    )
      continue
    const related = supplemental.flatMap(
      ([, test]) => s.match(test)?.slice(0, 1) ?? [],
    )
    if (
      !t.guard &&
      !pattern?.test(s) &&
      !related.length &&
      v.id !== t.topic &&
      !(t.topic === 'first' && v.id.startsWith('lesson-')) &&
      v.topic !== t.topic
    )
      continue
    const exact = keys.filter(
      (w) =>
        t.query.includes(w) &&
        s.toLowerCase().includes(w) &&
        !weakTerms.test(w),
    )
    const matches = cross.map(
      (g) => g.map((re) => s.match(re)?.[0]).filter(Boolean) as string[],
    )
    const concepts = matches.filter((m) => m.length)
    const score =
      related.length * 15 +
      exact.length * 3 +
      concepts.length * 5 +
      Math.min(2, concepts.flat().length) +
      (v.desc === v.name ? 0 : 1) +
      (['产品与运营手册', '实践指南'].includes(v.group) ? 10 : 0)
    weight.set(v.id, score)
    if (
      !t.guard &&
      !t.topic &&
      cross.length &&
      supplemental.length &&
      !related.length &&
      exact.length < 2
    )
      continue
    if (
      !t.guard &&
      !t.topic &&
      supplemental.some((pair) => pair[2] === 'required') &&
      !related.length
    )
      continue
    pool.push(v)
    if (!t.close && !t.guard && t.topic !== 'first') {
      const hits = specific.filter((w) => s.toLowerCase().includes(w))
      if (
        hits.length ||
        (related.length &&
          (concepts.length ||
            exact.length ||
            related.length > 1 ||
            supplemental.some(
              (pair) => pair[2] === 'distinctive' && pair[1].test(s),
            ))) ||
        concepts.length >= 2
      )
        extras.push({
          v,
          hits: [
            ...new Set([...hits, ...related, ...concepts.flat(), ...exact]),
          ],
          score: hits.length * 7 + score,
        })
    }
  }
  const byText = rank(x, pool)
  const extra = extras
    .sort((a, b) => b.score - a.score)
    .slice(0, 10)
    .map(({ v, hits }) => ({
      ...v,
      why: '标题或简介含「' + hits.slice(0, 3).join('、') + '」',
    }))
  const checked = base.map((v) => ({ ...v, why: '人工核对库中的相近做法' }))
  const combined = uniqueRefs([...byText, ...extra], [], 20)
  if (t.topic !== 'first' && !t.close)
    combined.sort((a, b) => (weight.get(b.id) || 0) - (weight.get(a.id) || 0))
  const first = combined.filter(
    (v) => v.id === t.topic || v.group === '实操样本',
  )
  const diversified = combined.filter(
    (v, i, arr) => arr.findIndex((a) => a.group === v.group) === i,
  )
  return uniqueRefs(
    [
      ...checked,
      ...first,
      ...combined.slice(0, 2),
      ...diversified,
      ...combined,
    ],
    [],
    10,
  ).map((v) => ({
    ...v,
    grade: 'adjacent',
    why: '本机检索 · ' + v.why,
    limit:
      v.limit ||
      (v.desc === v.name
        ? '仅有题名，请回原文核对。'
        : '目录简介仅供对照，需查看原文核实服务与定价。'),
  }))
}
// Use only public non-title material for automatic Qwen context. A privacy
// boundary is enforced by matching the canonical public ID, URL, title and abstract.
export function contextForStudy(
  x: Ask,
  picked: Item[],
  matches: Ref[],
  publicById: Map<string, Item>,
) {
  const chosen: Ref[] = picked.map((v) => ({
    ...v,
    grade: 'manual',
    why: '手动加入的参考，不计入搜索来源',
  }))
  const approved = uniqueRefs(matches, chosen, 10).filter((v) => {
    const origin = publicById.get(v.id)
    return (
      !!origin &&
      origin.name === v.name &&
      origin.desc === v.desc &&
      origin.url === v.url &&
      v.name !== v.desc &&
      v.desc.length > 12 &&
      !['voice', 'show'].includes(v.kind)
    )
  })
  const priority = approved.length
    ? [
        approved[0],
        ...approved
          .slice(1)
          .sort(
            (left, right) =>
              Number(left.group === approved[0].group) -
              Number(right.group === approved[0].group),
          ),
      ]
    : []
  const refs = [...chosen]
  const signals = chosen.length
    ? material(assemble(x, chosen, false)).signals
    : []
  for (const candidate of priority) {
    const v: Ref = {
      ...publicById.get(candidate.id)!,
      why: '本机自动匹配的公开摘要，需核对原文',
      grade: 'adjacent',
    }
    if (refs.length >= 5 || refs.length >= chosen.length + 2) break
    const [s] = material(assemble(x, [v], false)).signals
    if (!opportunityRequest.shape.signals.safeParse([...signals, s]).success)
      continue
    refs.push(v)
    signals.push(s)
  }
  return { refs, signals: signals.length ? signals : undefined }
}
