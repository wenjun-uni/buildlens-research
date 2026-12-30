import seeds from '../data/signals.json'
import {
  reference,
  unsafeText,
  type RefItem,
  type Book,
  type Inputs,
} from './ideasModel'
import { safeUrl } from './validate'
import { uid, now, redact } from './utils'
export type Signal = (typeof seeds)[number]
export type Entry = RefItem & {
  tags: string
  lane: string
  region: string
  detail?: Signal
  fallback?: string
}
export function justRef(row: RefItem): RefItem {
  const { id, url, name, source, fact, pattern, kind } = row
  return { id, url, name, source, fact, pattern, kind }
}
export const lanes: Record<string, string> = {
  内容创作: 'writing',
  电商零售: 'shops',
  办公提效: 'office',
  学习教育: 'study',
  开发工具: 'dev',
  生活服务: 'life',
}
export const starters: Entry[] = seeds.map((d) => ({
  ...d,
  kind: '精选',
  detail: d,
  tags: [d.lane, d.title, d.pain, d.who, d.offer].join(' '),
}))
const categories = [
  [
    '内容创作',
    '推文 排版 公众号 文案 内容 短视频 自媒体 创作 博客 播客 文章 字幕 小红书 视频 剪辑 图文 拍摄 编辑 加工 海报 文本 社媒 直播 博主 录音 音频 social media podcast creator writing video editing publishing marketing newsletter transcription content',
  ],
  [
    '电商零售',
    '电商 上架 货品 选品 外贸 店铺 商家 淘宝 供货 库存 商品 报价 订单 零售 卖家 供应 选货 退货 客服 询盘 销售 出海 跨境 物流 ecommerce e-commerce retail logistics shopping shopify supply chain sales inventory marketplace merchants',
  ],
  [
    '办公提效',
    '办公 表格 统计 数据 处理 行政 文件 会议 协作 文档 发票 简历 工作流 招聘 求职 手工 单据 自动化 管理 报表 分类 录入 对账 整理 团队 文件 任务 排班 重复 spreadsheet documents expense productivity workflow office crm automation calendar finance management',
  ],
  [
    '学习教育',
    '学习 教学 英语 背单词 教育 培训 课程 语言 考试 练习 笔记 复习 知识 老师 教师 题库 学生 课堂 文献 学校 家长 教案 作业 辅导 education learning teacher courses study training schools lesson tutoring edtech flashcards',
  ],
  [
    '生活服务',
    '门店 客户 到店 营销 咖啡 餐厅 餐饮 餐馆 做饭 菜单 菜谱 预订 预约 租房 房东 租客 出行 旅行 生活 家政 书店 酒店 维修 宠物 理发 社区 餐食 健身 旅游 本地 线下 收租 local service restaurant café food real estate travel recipes hospitality housing booking',
  ],
  [
    '开发工具',
    '技术 编程 软件 研发 应用 编码 代码 开发 网站 程序 测试 工具 插件 开源 数据库 运维 developer engineering code hosting programming database github open-source devops software',
  ],
] as const
const topics = categories.map(
  ([name, keywords]) => [name, keywords.split(' ')] as const,
)
const groups = [
  '网店,电商,货品,商品,shopify,ecommerce,e-commerce,店铺,上架,供应商,供货商,卖家',
  '补货,库存,采购,仓储,进销存,inventory,stock',
  '表格,excel,spreadsheet,csv,数据清洗,表单,单据',
  '扫描件,扫描,文字识别,ocr,发票',
  '小红书,公众号,推文,排版,自媒体,创作者,内容创作',
  '剪辑,视频,短片,字幕,视频编辑,video,短视频',
  '音频,播客,podcast,转写,时间轴',
  '租房,租客,房东,租赁,收租',
  '英语,外语,外贸英语,英文,单词,语言学习,背词',
  '老师,教师,备课,课件,教案,教学,教育,education',
  '咖啡,餐厅,餐饮,餐馆,小吃,restaurant,外卖',
  '旅行,旅游,酒店,城市指南,旅行者,travel',
  '招聘,求职,简历,找工作,招人,招聘网站',
  '订单,下单,订货,订单管理,order management',
  '客户管理,客户关系,跟单,crm',
  '门店,巡店,连锁,实体店,商铺',
  '创业点子,没有想法,没想法,没方向,创业思路,找点子,没有点子,不知道做什么,创业想法,不知道从哪',
  '商机,创业,赚钱,副业,首单,获客,付费,变现',
  '微信,小程序,wechat,公众号',
  '管理笔记,笔记,知识库,文档,知识管理',
  '会议,纪要,会议记录,开会,meeting',
  '开源,代码,软件开发,程序员,编程,开发者,开发工具',
].map((t) => t.split(','))
const general = new Set(
  '我想 想做 可以 每次 每月 每日 每晚 每年 一下 作为 很多 每天 自己 一个 我们 都要 使用 需要 哪些 这个 遇到 之后 一些 怎么 有个 经常 帮我 比如 想要 知道 一个 麻烦 通过 整理 一家 一直 朋友 他们 时间 半天 工作 帮助 怎么样 用来 每周 初学者 不知道 没有 选择 到底 什么 很难 处理 我是 现在 客户 用户 重复 小店 大家 我在 想让 做好 需要 提供 找到 东西 不会 不想 发现 今天 时候 做个 功能 可以 觉得 特别 产品 想找 觉得 地方 我有 经常 问题'.split(
    ' ',
  ),
)
const segment = new Intl.Segmenter('zh-CN', { granularity: 'word' })
const terms = (s: string) => {
  const words = new Set<string>()
  const extra = new Set<string>()
  for (const t of segment.segment(s)) {
    const w = t.segment
    if (t.isWordLike && w.length > 1 && !general.has(w) && !/^\d+$/.test(w))
      words.add(w)
  }
  for (const g of groups)
    if (g.some((t) => s.includes(t)))
      for (const t of g)
        if (s.includes(t)) words.add(t)
        else extra.add(t)
  return {
    words: [...words].slice(0, 26),
    extra: [...extra].filter((t) => !words.has(t)).slice(0, 36),
  }
}
const wordset = (s: string) => s.toLowerCase().replace(/\s+/g, ' ')
const cache = new WeakMap<Entry, string>()
function hay(e: Entry) {
  let words = cache.get(e)
  if (!words) {
    words = wordset([e.name, e.source, e.tags, e.fact].join(' '))
    cache.set(e, words)
  }
  return words
}
export function laneOf(s: string) {
  const low = wordset(s)
  let best = 0,
    result = ''
  for (const [name, vocab] of topics) {
    const score = vocab.reduce((n, w) => n + (low.includes(w) ? 1 : 0), 0)
    if (score > best) {
      result = name
      best = score
    }
  }
  return result
}
export type Raw = {
  id: string
  name: string
  source: string
  url: string
  fact: string
  tags: string
  fallback?: string
}
export function indexRows(items: Raw[], kind: Entry['kind']) {
  return items.flatMap((row) => {
    const { id, url, name, source, fact, tags } = row
    if (
      !safeUrl(url) ||
      !name ||
      !source ||
      !fact ||
      unsafeText(name + fact) ||
      !/^[-a-z0-9_]{1,80}$/i.test(id)
    )
      return []
    const lane = laneOf(tags + ' ' + fact + ' ' + name)
    const region =
      source === 'Awesome Chinese Repos'
        ? '国内'
        : kind === '开源项目'
          ? '全球'
          : '海外'
    const pattern =
      kind === '创客课程'
        ? '提取一个能通过访谈或小样验证的原则。'
        : kind === '开源项目'
          ? '先查项目说明与许可证，尝试用现成工具完成一个步骤。'
          : '对照这个项目服务的行业与目标人群，核对其方法能否迁移。'
    return [
      {
        id,
        url,
        name: name.slice(0, 100),
        source: source.slice(0, 130),
        fact: fact.slice(0, 600),
        kind,
        tags,
        lane,
        region,
        pattern,
        fallback:
          row.fallback && safeUrl(row.fallback) ? row.fallback : undefined,
      },
    ]
  })
}
const broadTerms = new Set(['ai', '创业', '赚钱', '教育', '软件', '平台'])
export function score(entries: Entry[], query: string) {
  const q = wordset(query.trim()).slice(0, 400)
  if (!q) return entries.map((e) => ({ e, n: 0, hits: [] as string[] }))
  const { words, extra } = terms(q)
  return entries
    .flatMap((e) => {
      const all = hay(e)
      const has = (t: string) =>
        t === 'ai' ? /\bai\b|人工智能/.test(all) : all.includes(t)
      const hits = words.filter(has)
      const synonyms = extra.filter(has).slice(0, 3)
      const exact = has(q)
      if (!hits.length && !synonyms.length && !exact) return []
      let n =
        hits.reduce(
          (s, t) => s + (broadTerms.has(t) ? 2 : 7) + Math.min(t.length, 5),
          0,
        ) +
        synonyms.length * 2 +
        (exact ? 32 : 0) +
        (e.name.toLowerCase() === q ? 60 : 0)
      // A standalone tool tag carries more weight than a broad directory
      // heading, e.g. “电商” versus the whole “商业与电商” category.
      if (e.kind === '开源项目' && hits.length) {
        const tags = new Set(wordset(e.tags).split(' '))
        if (hits.some((w) => !broadTerms.has(w) && tags.has(w))) n += 5
      }
      if (e.detail && hits.length) n += 3
      return [{ e, n, hits: hits.length ? hits : exact ? [q] : synonyms }]
    })
    .sort((a, b) => b.n - a.n)
}
export function mix(entries: Entry[], q: string, picked: RefItem[]) {
  const chosen = [...picked]
  const found = score(entries, q)
  const topicsAsked = groups.filter((g) =>
    g.some((w) => q.toLowerCase().includes(w)),
  )
  const focus = topicsAsked.filter((g) => !g.includes('创业'))
  const relevant = focus.length
    ? found.filter(
        ({ e, hits }) =>
          focus.some((g) => g.some((word) => hay(e).includes(word))) ||
          (hits.length >= 2 && hits.some((w) => w.length >= 3)),
      )
    : found
  const candidates = (relevant.length ? relevant : found).filter(
    (t) =>
      !(t.e.id === 'city-worksheet' && !/城市|旅行|旅游|地图|指南/.test(q)),
  )

  const specific = candidates.filter((r) =>
    r.hits.some((w) => !broadTerms.has(w)),
  )
  const hits = specific.length ? specific : candidates
  const add = (e?: Entry) => {
    if (e && chosen.length < 3 && !chosen.some((x) => x.url === e.url))
      chosen.push(justRef(e))
  }
  const direct = hits[0]
  if (!direct) return chosen
  const seed = hits.find(
    (t) =>
      t.e.detail &&
      t.n >= Math.min(direct.n * 0.6, 12) &&
      !(t.e.id === 'city-worksheet' && !/城市|旅行|旅游|地图|指南/.test(q)),
  )
  if (seed) add(seed.e)
  for (const t of hits) {
    if (chosen.length >= 3) break
    if (!chosen.some((x) => x.kind === t.e.kind)) add(t.e)
  }
  for (const t of hits) {
    if (chosen.length >= 3) break
    add(t.e)
  }
  return chosen
}
export const draftInput: Inputs = { pain: '', who: '', resources: '' }
export function manual(input: Inputs, refs: RefItem[]): Book {
  const { pain, who, resources } = input
  const best = refs
    .map((r) => starters.find((x) => x.id === r.id && x.url === r.url)?.detail)
    .find(Boolean)
  const problem = pain.trim().slice(0, 240)
  const match =
    best &&
    score(
      starters.filter((x) => x.id === best.id),
      pain,
    )[0]
  const suitable =
    best &&
    match &&
    match.n >= 9 &&
    !(best.id === 'city-worksheet' && !/城市|旅行|旅游|地图|指南/.test(pain))
  const audience =
    who.trim() ||
    (suitable ? best?.who : '') ||
    '最近一周亲自处理过这件事、能决定是否购买服务的人'
  const example =
    best && suitable && (!who || who === best.who || match.hits.length >= 2)
  const offer = example
    ? best.offer
    : '用一份对方提供的脱敏样例，交付一次人工处理前后的对照和可复用步骤。'
  const channel =
    example && (!who || who === best.who)
      ? best.channel
      : '找 3 位「' +
        audience.slice(0, 80) +
        '」，先从熟人介绍或相关行业群的公开求助帖开始。征得同意后单独访谈。'
  const chat = example
    ? '最近一次做这件事时，哪一步最花时间？如果我先给你做「' +
      best.offer +
      '」，你愿意用自己的样例试一次吗？'
    : '你上一次遇到「' +
      problem.slice(0, 75) +
      '」是什么时候？现在怎么处理？能给我一份隐去个人信息的样例，让我试着做一遍吗？'
  return {
    id: uid(),
    created: now(),
    ...input,
    method: 'manual',
    refs: refs.map(justRef),
    done: [],
    decision: '待验证',
    result: '',
    plan: {
      customer: audience,
      problem,
      offer,
      channel,
      pitch: chat,
      adaptation: refs
        .map((r, i) => i + 1 + '. ' + r.name + ' · ' + r.pattern)
        .join('\n'),
      validation:
        '先访谈 3 人。至少 2 人能举出近期的真实例子，并且 1 人愿意提供样例或预约试做，再做小样。只有口头认可就先换场景。',
      risks:
        '这些资料没有证明你的目标客户会付钱。不要把相似产品的存在当成市场需求。先核实使用频次、现有支出和决策权。',
      steps: [
        '找到人。' + channel,
        '复盘最近一次。「' +
          problem.slice(0, 70) +
          '」发生了几次？记下原先的耗时和成本。',
        '交付一份小样。' +
          offer +
          (resources
            ? ' 优先用现有条件「' + resources.slice(0, 100) + '」。'
            : ' 用现有工具完成，先不开发软件。'),
        '请对方拿下一次真实任务复试。记下用时、哪里还要改，以及谁有权决定购买。',
        '按实际耗时和成本报一个单次试做价，明确范围和交付时间，记录对方是否愿意付费或明确拒绝的原因。',
      ],
      usedIds: refs.map((r) => r.id),
    },
  }
}
export function exportPlan(b: Book) {
  const p = b.plan
  return redact(
    [
      '# ' + b.pain,
      '',
      '生成方式 · ' +
        (b.method === 'manual'
          ? '本机验证模板'
          : b.method === 'external'
            ? '外部草稿'
            : '千问辅助分析') +
        ' · ' +
        b.created.slice(0, 10),
      '',
      ...(p.verdict ? ['## 可行性判断', p.verdict] : []),
      ...(p.economics ? ['## 每单收入与成本假设', p.economics] : []),
      '## 目标客户',
      p.customer,
      '## 问题',
      p.problem,
      '## 条件',
      b.resources,
      '## 参考与迁移',
      p.adaptation,
      '## 最小交付',
      p.offer,
      '## 找到客户',
      p.channel,
      '## 第一次沟通',
      p.pitch,
      '## 验证标准',
      p.validation,
      '## 不确定性',
      p.risks,
      '## 步骤',
      ...p.steps.map(
        (s, i) => '- [' + (b.done.includes(i) ? 'x' : ' ') + '] ' + s,
      ),
      '## 复盘',
      b.decision,
      b.result,
      '## 参考线索',
      ...b.refs.map(
        (r, i) =>
          i +
          1 +
          '. ' +
          r.name +
          ' · ' +
          r.source +
          ' · ' +
          r.kind +
          '\n' +
          r.fact +
          '\n' +
          r.url,
      ),
    ].join('\n\n'),
  )
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\]\(/g, ']\\(')
}
