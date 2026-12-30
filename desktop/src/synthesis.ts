import { type Study } from './plan'
import { type Item, type Ref } from './match'
type Finding = { title: string; lines: string[]; refs: number[] }

export const onlineReport = (s: Study) =>
  !!s.research?.mode.startsWith('千问联网')

export const localContext = (v: Ref) => !!v.why?.startsWith('本机自动匹配')
export const hasExcerpt = (v: Ref) =>
  v.grade !== 'manual' &&
  !localContext(v) &&
  v.status === 'matched' &&
  !!v.quote?.trim()

export function pageStatus(v: Ref) {
  if (localContext(v)) return '本机公开摘要'
  if (v.grade === 'manual') return '手动加入'
  if (hasExcerpt(v)) return '原文有相符片段'
  if (v.status === 'reachable' || v.status === 'matched')
    return '网页可达，正文未匹配'
  return '未能读取原文'
}

export function webDescription(v: Ref) {
  if (localContext(v)) return '目录简介　' + v.desc
  if (v.grade === 'manual') return '资料说明　' + v.desc
  if (v.desc.startsWith('仅题名相关')) return '核查状态　' + v.desc
  if (hasExcerpt(v) && v.desc.replace(/^网页摘录\s*·\s*/, '') === v.quote)
    return ''
  return '千问转述　' + v.desc.replace(/^千问转述\s*·\s*/, '')
}

// Group related hosts conservatively. Distinct domains alone don't prove
// independent reporting. No domain is inferred from a model-generated label.
function siteKey(v: Ref) {
  const name = new URL(v.url).hostname.replace(/\.$/, '')
  const multipart =
    /\.(?:com|org|net|gov|edu|ac|co|go|ne|or|mil)\.[a-z]{2}$/.test(name)
  return name
    .split('.')
    .slice(multipart ? -3 : -2)
    .join('.')
}

export function webEvidence(s: Study) {
  // Never mutate the sent order. [n] always indexes s.refs, even when the
  // sidebar presents a different order or the user filters the source list.
  const rows = s.refs.map((v, i) => ({
    v,
    n: i + 1,
    site: siteKey(v),
    cited: !!s.ai?.usedIds.includes(v.id),
    matched: hasExcerpt(v),
    direct: v.grade === 'direct' && v.category !== '已排除',
  }))
  const found = rows.filter(({ v }) => v.grade !== 'manual' && !localContext(v))
  const used = found.filter(({ cited }) => !s.ai || cited)
  const cases = found.filter(
    ({ v }) => v.kind === 'case' || /案例|实践|项目/.test(v.category),
  )
  const guidance = found.filter(
    (row) =>
      !cases.includes(row) &&
      /指南|研究|手册|专业资料|方法/.test(row.v.category),
  )
  const types = [
    cases.length ? cases.length + ' 条案例线索' : '未找到明确的案例',
    guidance.length
      ? guidance.length + ' 条专业资料线索'
      : '未找到明确的专业资料',
    found.some(({ v }) => v.category === '反例') ? '含反例' : '',
  ]
    .filter(Boolean)
    .join(' · ')
  const close = used.filter(({ direct, matched }) => direct && matched)
  const sites = new Set(close.map(({ site }) => site)).size
  const boundary = !used.length
    ? '没有可用于对照的联网证据。请补充场景和具体动作，再重新检索。'
    : !close.length
      ? '还没有同场景的相符原文，独立依据不足。请先核对关键操作和适用范围。'
      : sites < 2
        ? '同场景的相符原文只来自一个网站，独立依据不足。还需要其他机构或使用者的记录。'
        : '同场景的相符原文来自 ' +
          sites +
          ' 个网站。请确认它们是否转载了同一案例，并核对适用条件。'
  const rank = (row: (typeof rows)[number]) =>
    (row.matched ? 8 : 0) +
    (row.direct ? 4 : 0) +
    (row.cited ? 2 : 0) +
    (row.v.status === 'reachable' ? 1 : 0)
  const ranked = [...found].sort((a, b) => rank(b) - rank(a))
  const distinct = ranked.filter(
    (r, i) => ranked.findIndex((x) => x.site === r.site) === i,
  )
  const highlights = [
    ...distinct,
    ...ranked.filter((r) => !distinct.includes(r)),
  ]
    .filter((row) => row.v.category !== '已排除')
    .slice(0, 3)
  return {
    rows,
    highlights,
    found,
    types,
    used,
    sites,
    boundary,
    matched: found.filter(({ matched }) => matched).length,
    direct: found.filter(({ direct }) => direct).length,
  }
}

// A decision is traced to items in this report. Do not count a blog post
// and the company page of the same product as two customers.
type Thread = [string, string[], string, string]
const threads: Thread[] = [
  [
    '先统一字段，再谈批量上架',
    [
      'catalog-cleanup',
      'woocommerce-products',
      'merchant-specs',
      'excel-folder',
    ],
    '批量导入解决重复录入，规格标识解决同款混淆，跨文件汇总还要求表头一致。入口可以放在上传之前，先交一份“哪些行现在不能导入”的清单。',
    '拿两家供货商各 5 行，保留原文件。先让店主标出正确结果，再对照漏项数和复核时间。若导入模板本就能处理，就别卖一套重复工具。',
  ],
  [
    '摘要和交接是两件事',
    ['zoom-summary', 'gitlab-meeting'],
    '摘要模板可以提取行动项，团队共享文档则让缺席者有地方核对。两者都不能替别人承诺截止日。把未确认的负责人单独列出，交给参会人确认。',
    '让没有参会的人仅凭这页写出接下来的任务和负责人。比较原版与新版各需追问几次。',
  ],
  [
    '先见到客户，再做第一次交付',
    [
      'lesson-customers',
      'lesson-manual',
      'lesson-x-diy',
      'lesson-users-video',
      'lesson-pricing',
    ],
    '主动接触能验证你找不找得到用户，手工交付能验证对方会不会用。两种反馈不能互相代替。只有实际下单才能证明这次报价被接受。',
    '挑 3 位刚做过这件事的人，分别记录是否愿意看、是否交来素材、是否真的用了成品。请先征得对方同意。',
  ],
]
function host(v: Item) {
  return new URL(v.url).hostname.replace(/^www\./, '')
}
function compact(v: Item) {
  const text = v.lesson || v.desc
  return text.length > 124 ? text.slice(0, 123) + '…' : text
}
export function synthesis(s: Study): Finding[] {
  const rows = s.refs
  if (onlineReport(s)) {
    const e = webEvidence(s)
    if (!s.ai) return [{ title: '待补证据', lines: [e.boundary], refs: [] }]
    return [
      {
        title: e.sites < 2 ? '来源解读与局限' : '对照不同来源',
        lines: [s.ai.adaptation, s.ai.risks, e.boundary],
        refs: e.rows.filter((r) => r.cited).map((r) => r.n),
      },
    ]
  }
  if (!rows.length) return []
  const output: Finding[] = []
  for (const [title, keys, what, test] of threads) {
    const refs = keys
      .map((key) => 1 + rows.findIndex((v) => v.id === key))
      .filter(Boolean)
    if (refs.length < (keys.length === 2 ? 2 : 3)) continue
    if (
      keys[0] === 'catalog-cleanup' &&
      (!rows.some((v) => v.id === 'excel-folder') ||
        !rows.some((v) => v.id === 'merchant-specs'))
    )
      continue
    output.push({ title, lines: [what, test], refs })
  }
  if (s.ai)
    return [
      {
        title: '千问引用的依据',
        lines: [s.ai.adaptation, s.ai.risks],
        refs: rows.flatMap((v, i) =>
          s.ai!.usedIds.includes(v.id) ? [i + 1] : [],
        ),
      },
      ...output,
    ]
  if (output.length) return output
  const first = rows.find((v) => v.kind === 'case') || rows[0]
  const possible = rows.filter(
    (v) => v !== first && v.desc !== first.desc && v.name !== first.name,
  )
  const second =
    possible.find((v) => v.kind !== first.kind && host(v) !== host(first)) ||
    possible.find((v) => host(v) !== host(first)) ||
    possible[0]
  const ref = (v: (typeof rows)[number]) => 1 + rows.indexOf(v)
  if (!second)
    return [
      {
        title: '还需要另一种证据',
        lines: [
          first.name + ' · ' + compact(first),
          '只找到一条可用线索。先找一位正在用现有办法的人，记录哪一步确实费力。',
        ],
        refs: [ref(first)],
      },
    ]
  const same = host(first) === host(second)
  const principle =
    second.kind === 'research' || second.kind === 'voice'
      ? '把产品宣称解决的问题和真实场景分开。问试用者最近一次发生在什么时候，看两条线索是否说的是同一步。'
      : second.kind === 'method'
        ? '把方法里的一个动作移到实际流程里，保留原做法作对照。若多花时间或增加错误，就撤掉这一步。'
        : '请同一个人用相同材料分别尝试两种做法。记录能否完成、需要几次帮助、第二次主动选哪一种。'
  return [
    {
      title: '两条线索，如何做取舍',
      lines: [
        '[' + ref(first) + '] ' + first.name + '　' + compact(first),
        '[' + ref(second) + '] ' + second.name + '　' + compact(second),
        principle + (same ? ' 两条资料来自同一网站，仍需交叉核实。' : ''),
      ],
      refs: [ref(first), ref(second)],
    },
  ]
}
