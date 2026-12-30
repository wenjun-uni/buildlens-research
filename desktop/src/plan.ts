import { manualMatches } from './manualIndex'
import { audit, economicLine } from './audit'
import { proposal } from './reportIdeas'
import { gradeOf } from './material'
import type { Finding } from './match'
import {
  synthesis,
  webEvidence,
  onlineReport,
  pageStatus,
  webDescription,
  localContext,
  hasExcerpt,
} from './synthesis'
import { nextMove } from './action'
import { intent, type Ask, type Ref, type Item } from './match'
import type { OpportunityPlan } from './opportunitySchema'
import { breakdown } from './brief'
import recipes from '../data/recipes.json'
import signals from '../data/signals.json'
import { type ExportDoc, citationParts } from './exports'
export type Task = { label: string; done: boolean }
export type Study = {
  id: string
  created: string
  input: Ask
  refs: Ref[]
  semantic: boolean
  ai?: OpportunityPlan
  research?: Finding
  projects?: { entries: Item[]; queries: string[]; ok: string[] }
  localCandidates?: Item[]
  coverage?: { total: number; groups: number; matched: number }
  searchResults?: Item[]
  provider?: string
  aiWarnings?: string[]
  recovery?: { status: number; error: string; code: string }
  tasks: Task[]
  memo: string
  result: string
  amount: number
  price: number
  cost: number
  minutes: number
  rate: number
  custom?: string
  web?: string[]
}
export type Outline = {
  title: string
  who: string
  action: string
  pitch: string
  channel: string
  check: string
  sample: string
  risk: string
  price: number
  cost: number
  minutes: number
  offer: string
  steps: string[]
  question: string
}
function first(input: Ask): Outline {
  return {
    title: '用一份小样，找到第一个愿意试的人',
    who:
      input.who ||
      '你能直接联系、最近一周反复做同一件事的三个人。先从一位老同事或熟人开始。',
    question: '你能替谁省下一次重复劳动？先确认一个人愿意给你看现有做法。',
    action:
      '今天找一位' +
      (input.who.trim()
        ? '你能联系到的「' + input.who.trim() + '」'
        : '认识的人') +
      '，问清上周哪件事他做了两遍。征得同意后，用一份去掉隐私的材料做出前后对照，限时 20 分钟。',
    channel:
      '翻看最近聊过工作的人，挑出三位能自己决定是否采用小样的人。先单独问一位，记录他原本怎么做、花多久。',
    sample:
      '首个试单 · 可发给对方的一页对照' +
      (input.res.trim() ? '\n现有条件｜' + input.res.trim() : '') +
      '\n你原来要做｜____（最近一次）\n原来的做法｜____ 步，约 ____ 分钟\n我替你试做了｜____（只取一条）\n还需本人核对｜____\n下次你能直接用吗？最想先改哪一处？\n\n填写示例 · 假设对方常需整理通知\n原文｜周五下班前大家把报名表发到组里。\n交付｜参与人 · 全员  /  动作 · 发报名表至组群  /  截止 · 周五下班前  /  待确认 · 表格在哪领',
    offer:
      '第一次只交一条可用成品。对方实际用过，再试报一次性价格，写清数量、交付时间和可改次数。',
    pitch:
      '最近有没有一件事，你上周至少重复做过两次？我想试着帮你省一步。方便给我看个去掉隐私的例子吗？我只试做一条，你用过后告诉我哪里还费事就行。',
    steps: [
      '列出 3 位能联系的人，给其中一位发出请求。',
      '确认困扰和现有做法，先征得同意，拿一条脱敏示例试做。',
      '把前后对照交给对方，问他下次是否会直接采用。',
      '若实际采用，说明下一份交什么、何时交、多少钱。记录拒绝原因或实收金额。',
    ],
    risk: '材料只能支持获客方法。熟人的鼓励和口头意愿都不能当作成交。',
    check:
      '一周内问 3 人。无人愿意拿出示例就换问题，试用后无人复用就改成品。有人愿意再次使用，再试一次明确报价。',
    price: 49,
    cost: 0,
    minutes: 45,
  }
}
export function outline(input: Ask, refs: Ref[], research?: Finding): Outline {
  if (research?.mode.startsWith('千问联网')) {
    // There may be a completed search but no generated plan. Keep it usable as
    // a research note without inventing a buyer, price, product or trial.
    const best =
      refs.find((v) => v.grade === 'direct' && hasExcerpt(v)) ??
      refs.find((v) => v.grade === 'direct') ??
      refs.find((v) => v.grade !== 'manual')
    const task = research.task || input.pain
    const action = best
      ? '打开《' +
        best.name +
        '》，确认原文中谁在做、怎么做，能否对应「' +
        task +
        '」。'
      : '补充一次实际经历，写清由谁操作、用了什么工具、具体在哪一步遇到困难。'
    return {
      title: research.task || research.field || input.pain,
      who: input.who,
      question: task,
      action,
      channel: '',
      sample: '',
      offer: '',
      pitch: '',
      risk: '现有资料无法证明使用效果和付费意愿。',
      check: '记录实际做法和原文之间的差异，补充独立依据。',
      steps: [action],
      price: 0,
      cost: 0,
      minutes: 0,
    }
  }
  const t = intent(input)
  if (t.topic === 'first' && refs.some((v) => v.id.startsWith('lesson-')))
    return first(input)
  const s = signals.find((x) => x.id === t.topic)
  if (s && refs.some((v) => v.id === s.id)) {
    const r = (recipes as Record<string, (typeof recipes)['wechat-layout']>)[
      s.id
    ]
    return {
      ...r,
      title: s.title,
      offer: s.offer,
      who: input.who || s.who,
      channel: s.channel,
      question: s.pattern,
    }
  }
  return nextMove(input, refs, research)
}
export function assemble(
  input: Ask,
  refs: Ref[],
  semantic: boolean,
  research?: Finding,
): Study {
  const o = outline(input, refs, research)
  return {
    id: crypto.randomUUID(),
    created: new Date().toISOString(),
    input,
    refs,
    semantic,
    research,
    tasks: o.steps.map((label) => ({ label, done: false })),
    memo: '',
    result: '还没试',
    amount: 0,
    price: o.price,
    minutes: o.minutes,
    cost: o.cost,
    rate: research?.mode.startsWith('千问联网') ? 0 : 30,
  }
}
export const formatMoney = (n: number) => '¥' + n.toFixed(2)
export const balance = (s: Study) =>
  s.price - s.cost - (s.rate * s.minutes) / 60
export function inference(s: Study) {
  const o = outline(s.input, s.refs, s.research),
    e = s.refs
  if (onlineReport(s)) {
    const proof = webEvidence(s)
    if (!s.ai)
      return proof.found.length
        ? '已保存检索结果，交叉分析尚未完成。暂时无法判断是否值得投入。'
        : '没有找到足以支撑分析的联网资料，暂时无法判断是否值得投入。'
    const check = audit(s)
    if (check.level === 'stop') return check.headline + '。以下方案待复核。'
    if (proof.sites < 2) return proof.boundary
    return s.ai.verdict || s.ai.problem
  }
  if (!e.length)
    return '暂未找到可以核对的直接资料。以下只提供小范围观察练习，暂缓投入。'
  if (s.ai) {
    const check = audit(s)
    if (check.level === 'stop')
      return (
        check.headline +
        '。以下为待复核的模型草案。请先核对每单成本、业务授权和来源，再决定是否报价。'
      )
    if (!s.refs.some((v) => v.grade === 'direct'))
      return '缺少直接行业证据。先验证问题和实际操作，模型拟定的客户、价格与成交可能性均未证实。'
    if (check.flags.length)
      return check.headline + '。模型判断仅供试验设计使用。'
    return s.ai.verdict || s.ai.adaptation
  }
  const t = intent(s.input)
  if (e.length === 1) return '只有一条相关线索，先补独立证据。' + o.question
  if (t.topic === 'first')
    return '先验证能否拿到一份真实需求。有人愿意让你试做、用过后又来找你，再谈下一单。'
  return o.question + ' 先小范围试用，尚无足够证据估计成交率。'
}
export function noteFor(v: Item) {
  return (
    v.lesson ||
    (v.kind === 'voice'
      ? '查看原帖中发生问题的具体条件，反例和原帖同样重要。'
      : v.kind === 'research'
        ? '核对样本、问题定义和研究局限。'
        : v.kind === 'method'
          ? '取其中一个步骤做验证，不能直接推断有需求。'
          : breakdown(v).pattern)
  )
}

export type EvidenceRow = {
  v: Ref
  n: number
  origin:
    '联网资料' | '本机摘要' | '本机资料' | '人工补查' | '本机候选' | '自选资料'
  detail: string
  desc: string
  limit: string
  cited: boolean
  excluded: boolean
  supplement: boolean
  quote: string
}
function evidenceFor(s: Study) {
  const online = onlineReport(s)
  const seen = new Set(s.refs.map((v) => v.url))
  const rows: EvidenceRow[] = s.refs.map((v, i) => {
    const excluded = v.category === '已排除'
    const cited = !!s.ai?.usedIds.includes(v.id)
    const self = v.grade === 'manual'
    const included = online && localContext(v)
    const status = included
      ? '未计入联网搜索'
      : online && !self
        ? pageStatus(v)
        : ''
    const quote = online && !included && hasExcerpt(v) ? v.quote! : ''
    const summary = online && !included ? webDescription(v) : v.desc
    return {
      v,
      n: i + 1,
      origin: included
        ? '本机摘要'
        : self
          ? '自选资料'
          : online
            ? '联网资料'
            : '本机资料',
      detail: [
        excluded ? '已排除' : gradeOf(v),
        status,
        cited && !excluded ? '模型引用' : '',
      ]
        .filter(Boolean)
        .join(' · '),
      desc: summary,
      quote,
      limit:
        v.limit ||
        (excluded
          ? '这项资料没有覆盖问题中的关键操作。'
          : included
            ? '仅为资料库中收录的公开摘要，未在联网检索中核实。'
            : online && !self && !quote
              ? '未在网页中匹配到这段描述，暂时只能作为线索。'
              : v.grade === 'direct'
                ? '资料描述了做法，缺少在本场景的效果和成交记录。'
                : '适用对象或操作环节有差异，不能直接推断效果。'),
      cited,
      excluded,
      supplement: false,
    }
  })
  function add(v: Item & Partial<Pick<Ref, 'grade' | 'why'>>, manual: boolean) {
    if (seen.has(v.url)) return
    seen.add(v.url)
    rows.push({
      v: { ...v, why: v.why || '' },
      n: rows.length + 1,
      origin: manual ? '人工补查' : '本机候选',
      detail: manual
        ? '人工核对的摘要 · 独立补充'
        : '相邻做法 · 未计入模型引用',
      desc: v.desc,
      quote: '',
      limit:
        v.limit ||
        (manual
          ? '人工补查只核对了所述做法。'
          : '资料库简介仅供对照，具体适用范围仍待核实。'),
      cited: false,
      excluded: false,
      supplement: true,
    })
  }
  manualMatches(s.input.pain).forEach((v) => add(v, true))
  s.localCandidates?.forEach((v) => add(v, false))
  return rows
}

function exampleFor(s: Study) {
  // The local pattern library supplies a worked example even on a web report.
  // It is never presented as an item fetched online or produced by the model.
  return proposal(s, outline(s.input, s.refs))
}
export function editableBrief(s: Study) {
  return s.custom ?? exampleFor(s).sample
}

export function pricing(s: Study, review = audit(s)) {
  const q = review.model
  const labor = (s.minutes * s.rate) / 60
  const ready = s.minutes > 0 && s.rate > 0
  const threshold = Math.ceil((labor + s.cost - 1e-9) * 100) / 100
  const after = balance(s)
  const local = ready
    ? '按 ' +
      s.minutes +
      ' 分钟、时薪 ' +
      formatMoney(s.rate) +
      '、直接支出 ' +
      formatMoney(s.cost) +
      ' 估算，保本价 ' +
      formatMoney(threshold) +
      '。' +
      (s.price
        ? '报价 ' +
          formatMoney(s.price) +
          ' 时每单结余 ' +
          formatMoney(after) +
          '。'
        : '尚未填写报价。')
    : '缺少交付时间或时薪，暂时无法估计保本价。'
  const model = q
    ? q.price === 0
      ? '这份免费样品的单次成本约 ' + formatMoney(q.breakEven) + '。'
      : '按模型假设报价 ' +
        formatMoney(q.price) +
        '，每单' +
        (q.balance < 0
          ? '亏损 ' + formatMoney(-q.balance)
          : q.balance === 0
            ? '刚好保本'
            : '结余 ' + formatMoney(q.balance)) +
        '。保本价 ' +
        formatMoney(q.breakEven) +
        '。'
    : ''
  const conflicts = review.flags.filter((f) =>
    [
      'arithmetic',
      'margin',
      'discount',
      'missing-economics',
      'price',
      'labor',
    ].includes(f.code),
  )
  return {
    model,
    ready,
    after,
    threshold,
    local,
    labor,
    conflicts,
    caption: '均为成本假设，未核实买家愿付的价格。未另计推广、返工和税费。',
    modelLine: q ? economicLine(q) : '',
  }
}

export function studyReport(s: Study) {
  const online = onlineReport(s),
    a = s.ai,
    r = s.research
  const proposal = exampleFor(s)
  const rows = evidenceFor(s)
  const web = online ? webEvidence(s) : null
  const primary = rows.filter(
    (v) =>
      !v.supplement &&
      !v.excluded &&
      v.v.grade !== 'manual' &&
      v.v.group !== '通用验证方法' &&
      (!a || v.cited),
  )
  const direct = primary.filter(
    (v) => v.v.grade === 'direct' && (!online || v.quote),
  )
  const manual = rows.filter((v) => v.origin === '人工补查')
  const extra = rows.filter((v) => v.origin === '本机候选')
  const review = audit(s)
  const proof = web
    ? !web.sites
      ? '联网资料中没有可核对的同场景原文。'
      : web.sites === 1
        ? '能核对的同场景原文只有一个网站，缺少独立佐证。'
        : '同一操作在 ' +
          web.sites +
          ' 个网站找到对应片段，是否独立报道仍待确认。'
    : direct.length
      ? '本机资料中有 ' + direct.length + ' 条同场景候选，尚未逐页核对原文。'
      : primary.length
        ? '本机只找到相近做法，还没有同场景的直接证据。'
        : '现有资料没有覆盖问题里的关键操作。'
  const warnings = [...new Set(s.aiWarnings || [])]
  const human = warnings
    .find((w) => /^人工复核/.test(w))
    ?.replace(/^人工复核[　\s]+/, '')
  const notices = warnings.filter(
    (w) => !/^人工复核|^分析引用中有正文片段可核对的独立站点不足两个/.test(w),
  )
  if (s.recovery)
    notices.push(
      '云端返回 ' +
        s.recovery.status +
        ' · ' +
        s.recovery.code +
        '，本次由本机千问恢复。',
    )
  if (!a && online) notices.push('仅有联网检索记录，模型未完成综合分析。')
  const coverage = s.coverage
    ? '本机比对 ' +
      s.coverage.total.toLocaleString('zh-CN') +
      ' 条资料，覆盖 ' +
      s.coverage.groups +
      ' 组。'
    : ''
  const trace = r
    ? [
        r.mode,
        (online ? '检索返回 ' : '初筛 ') +
          r.examined +
          ' 条，' +
          (online ? '尝试读取 ' : '模型复核 ') +
          r.reviewed +
          ' 条。',
        r.terms.length ? '检索词　' + r.terms.join(' · ') : '',
      ].filter(Boolean)
    : []
  const record = online
    ? a
      ? s.provider || '千问联网分析'
      : '仅检索记录'
    : a
      ? s.provider || '模型分析'
      : '本机资料草案'
  const risk = review.flags.filter((f) =>
    [
      'quote',
      'source-quote',
      'quantity',
      'attribution',
      'payer',
      'payment',
      'missing-reference',
      'fragment',
      'untraceable',
    ].includes(f.code),
  )
  // Keep a disputed attribution out of the lead. The diagnostic retains
  // the original fragment for inspection without promoting it to a fact.
  if (
    a &&
    proposal.point === a.problem &&
    risk.some((f) => f.field === '问题')
  ) {
    proposal.point =
      '模型补充的细节缺少原话支持，以下产品构想只依据你描述的需求讨论，不采用这些数字作收益预测。'
  }
  const focus =
    proposal.kind === '问题边界'
      ? '资料不足'
      : !direct.length
        ? '待核实的产品构想'
        : '有相关做法 · 效果待证'
  // Supplemental material is numbered after submitted sources. It never changes
  // the order of the original citations or the web coverage calculation.
  const preferred = [
    ...manual,
    ...direct,
    ...primary.filter((v) => !direct.includes(v)),
    ...extra,
  ]
  const highlights = [
    ...preferred.filter((row) => row.v.group !== '我的资料'),
    ...preferred.filter((row) => row.v.group === '我的资料'),
  ]
    .filter((v) => v.origin !== '联网资料' || !!v.quote || !!v.desc)
    .slice(0, 3)
  const matched =
    !a && !online
      ? synthesis(s).find(
          (v) =>
            v.title === '摘要和交接是两件事' ||
            v.title === '先统一字段，再谈批量上架' ||
            v.title === '先见到客户，再做第一次交付',
        )
      : undefined
  const note = a?.adaptation || (matched?.lines[0] ?? '')
  const sample = s.custom ?? proposal.sample
  const economics = pricing(s, review)
  return {
    online,
    web,
    rows,
    highlights,
    manual,
    extra,
    direct,
    proposal,
    focus,
    sample,
    economics,
    review,
    proof,
    risk,
    trace,
    coverage,
    human,
    notices,
    record,
    note,
  }
}
export type StudyReport = ReturnType<typeof studyReport>

export function documentOf(s: Study, report = studyReport(s)): ExportDoc {
  const {
    rows,
    proposal: idea,
    sample,
    economics: cost,
    proof,
    human,
    note,
    coverage,
    trace,
    notices,
    record,
    focus,
    risk,
    highlights,
  } = report
  const allowed = rows.filter((r) => r.cited).map((r) => r.n)
  const sections: ExportDoc['sections'] = []
  function add(title: string, text: (string | undefined)[], refs?: number[]) {
    const lines = text.filter((x): x is string => !!x?.trim())
    if (lines.length)
      sections.push({
        title,
        lines,
        refs: refs ?? [
          ...new Set(
            lines.flatMap((l) =>
              citationParts(l, allowed)
                .map((x) => x.n)
                .filter(Boolean),
            ),
          ),
        ],
      })
  }
  add(
    '研究问题',
    [
      s.input.pain,
      s.input.who && '目标使用者　' + s.input.who,
      s.input.res && '可用条件　' + s.input.res,
    ],
    [],
  )
  add('研究判断 · ' + focus, [idea.point, idea.design, proof, human])
  if (s.ai && idea.kind === '示例')
    add('模型对这次问题的判断', [s.ai.problem, s.ai.offer, s.ai.risks])
  add(
    '同行做法与差异',
    highlights.map(
      (row) =>
        '[' +
        row.n +
        '] ' +
        row.v.name +
        ' · ' +
        row.origin +
        '　' +
        (row.quote || row.desc),
    ),
    highlights.map((r) => r.n),
  )
  add('适用范围', [
    idea.constraint,
    note,
    ...risk.map((f) => f.field + '　' + f.note),
  ])
  add(
    s.custom !== undefined
      ? '我的交付稿'
      : idea.kind === '示例'
        ? '交付样稿 · 虚构示例'
        : '产品构想',
    [sample],
    [],
  )
  add('谁可能需要这份交付', [idea.audience, idea.value])
  add('单次报价与成本', [
    cost.model,
    cost.modelLine,
    ...cost.conflicts.map((f) => f.note),
    cost.ready ? '工作区假设　' + cost.local : !cost.model ? cost.local : '',
    cost.caption,
  ])
  if (s.memo || s.amount)
    add(
      '保存的备注',
      [s.memo, s.amount ? '已记录实收　' + formatMoney(s.amount) : ''],
      [],
    )
  add(
    '检索范围与限制',
    [
      coverage,
      ...trace,
      proof,
      rows.some((r) => r.origin === '本机摘要')
        ? '本机摘要纳入模型材料，未计入联网搜索。'
        : '',
      ...notices,
      rows.some((r) => r.supplement)
        ? '人工补查和本机候选均为独立补充，未计入联网结果和模型引用。'
        : '',
    ],
    [],
  )
  for (const row of rows) {
    const { v, n } = row
    add(
      '[' + n + '] ' + v.name,
      [
        [row.origin, v.source, row.detail].filter(Boolean).join(' · '),
        row.quote && '原文摘录　' + row.quote,
        row.desc,
        v.why && '关联依据　' + v.why,
        '适用范围　' + row.limit,
      ],
      [n],
    )
  }
  return {
    title: idea.title,
    subtitle: [record, s.research?.field].filter(Boolean).join(' · '),
    created: new Date(s.created).toLocaleString('zh-CN'),
    sections,
    sources: rows.map(({ v, origin, desc, quote }) => ({
      name: v.name,
      source: origin + ' · ' + v.source,
      url: v.url,
      desc: desc || quote,
    })),
  }
}
