import { reference, unsafeText, type Inputs, type RefItem } from './ideasModel'
import { justRef, score, type Entry } from './radar'
import { opportunityRequest } from './opportunitySchema'

// Only use these as prompts for verification. A lesson on acquiring customers
// is not evidence that customers in a particular market will pay.
const methods = ['lesson-users-video', 'lesson-pricing', 'lesson-manual']
const firstSale = [
  'lesson-customers',
  'lesson-manual',
  'lesson-x-diy',
  'lesson-pricing',
  'lesson-users-video',
]
const discovery = ['lesson-ai-ideas', 'lesson-idea-fit', 'lesson-pick-one']
const generic = new Set(
  'ai 人工智能 创业 副业 收入 赚钱 变现 客户 付费 业务 寻找 生意 服务 工具 应用 案例 项目 还是 一位 第一 开始 使用 通过 解决 方案 方法 获客 试做 就要 机会 找点子 创业想法 方向 软件 网站 决定 可能 需要 用户 想法 一款 内容 平台 兼职 想用 觉得 所以 事情 时间 没有 如何 怎么 别人 发现 不会 能力 自己 一样 现在 但是 可以 每天'.split(
    ' ',
  ),
)
function canonical(s: string) {
  return s.normalize('NFKC').toLowerCase().replace(/\s+/g, '')
}

export function crossmatch(
  entries: Entry[],
  input: Inputs,
  pinned: RefItem[],
): RefItem[] {
  const chosen: RefItem[] = []
  const seen = new Set<string>()
  const kinds = new Map<string, number>()
  const regions = new Set<string>()
  const byId = new Map(entries.map((e) => [e.id, e]))

  function add(row: RefItem | undefined, pin = false) {
    if (!row || chosen.length >= 10 || seen.has('id:' + row.id)) return
    const candidate = justRef(row)
    if (!pin && candidate.kind === '创客课程')
      candidate.pattern = '仅作验证方法参考，不能证明具体行业需求或付费意愿。'
    const parsed = reference.safeParse(candidate)
    if (!parsed.success || unsafeText(JSON.stringify(parsed.data))) return
    const { id, name, fact, pattern, url, kind } = parsed.data
    if (
      !opportunityRequest.shape.signals.element.safeParse({
        id,
        name,
        fact,
        pattern,
      }).success
    )
      return
    const keys = [
      'id:' + id,
      'url:' + canonical(url.split('#')[0].replace(/\/$/, '')),
      'name:' + canonical(name),
      'fact:' + canonical(fact),
    ]
    if (keys.some((k) => seen.has(k))) return
    keys.forEach((k) => seen.add(k))
    chosen.push(parsed.data)
    kinds.set(kind, (kinds.get(kind) || 0) + 1)
    const region = byId.get(id)?.region
    if (region) regions.add(region)
  }
  for (const ref of pinned.slice(0, 3)) add(ref, true)

  const question = [
    input.pain.trim().slice(0, 300),
    input.who.trim().slice(0, 99),
  ].join(' ')
  if (!question.trim()) return chosen
  const acquisition =
    /首单|首批|第一.{0,8}(客户|顾客|单|订单|买家)|找.{0,6}(客户|客源)|付费客户|获客|拉新|试单|冷启动|怎么接单/.test(
      question,
    )
  const exploring =
    /点子|创业|副业|赚钱|变现|想法|不知道做什么|没方向|没思路|找不到方向/.test(
      question,
    )
  const pricing = /定价|收费|报价|收多少钱|付钱|付费意愿/.test(question)

  // Scan the whole catalog. Use available skills as a tie-breaker, never
  // as an independent reason to add an unrelated project.
  const matched = score(entries, question).filter(
    ({ e, n, hits }) =>
      n >= 4 &&
      hits.some((w) => !generic.has(w)) &&
      (e.id !== 'city-worksheet' || /城市|旅行|旅游|地图|指南/.test(question)),
  )
  const skills = new Set(
    input.resources.trim()
      ? score(
          matched.map(({ e }) => e),
          input.resources,
        )
          .filter(({ hits }) => hits.some((w) => !generic.has(w)))
          .map(({ e }) => e.id)
      : [],
  )
  const results = matched
    .map(({ e, n }) => ({
      e,
      rank: n + (skills.has(e.id) ? 3 : 0) + (e.kind === '精选' ? 2 : 0),
    }))
    .sort((a, b) => b.rank - a.rank)

  const methodIds = acquisition
    ? firstSale
    : pricing
      ? ['lesson-pricing', 'lesson-x-diy', 'lesson-customers']
      : exploring
        ? discovery
        : methods
  for (const id of methodIds.slice(0, acquisition ? 3 : 1)) add(byId.get(id))
  // If the user has no sector yet, select examples for problem discovery,
  // selling to a narrow audience and charging for a service respectively.
  if (
    (acquisition || exploring) &&
    !results.some(({ e }) => e.kind !== '创客课程')
  ) {
    for (const id of ['idea-review', 'niche-jobs', 'tool-maintenance'])
      add(byId.get(id))
  }

  // Reserve two slots for independent validation and pricing guidance.
  // Prefer distinct types and domestic / overseas perspectives when relevant.
  const minimum = Math.min(10, (results[0]?.rank ?? 0) * 0.5)
  for (const diverse of [true, false]) {
    for (const { e, rank } of results) {
      if (chosen.length >= 8 || rank < minimum) break
      const count = kinds.get(e.kind) || 0
      if (count >= 3 || (diverse && count && regions.has(e.region))) continue
      add(e)
    }
  }
  for (const id of [...methodIds, ...methods]) add(byId.get(id))
  return chosen
}
