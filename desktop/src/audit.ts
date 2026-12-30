import type { Study } from './plan'
import { onlineReport, hasExcerpt } from './synthesis'

type BaseQuote = Pick<Study, 'price' | 'cost' | 'minutes' | 'rate'>
export type Economics = BaseQuote & {
  balance: number
  breakEven: number
  maxMinutes: number | null
  claimed: number | null
}
export type AuditFlag = {
  code: string
  field: string
  note: string
  excerpt?: string
}
type Grade = 'direct' | 'adjacent' | 'manual' | 'unknown'
export type Check = {
  level: 'stop' | 'review' | 'test'
  headline: string
  flags: AuditFlag[]
  model: Economics | null
  manual: Economics | null
  refs: {
    id: string
    name: string
    index: number
    grade: Grade
    used: boolean
  }[]
  evidence: string
}

function clean(s: string) {
  return s
    .normalize('NFKC')
    .replace(/[−﹣]/g, '-')
    .replace(/(?<=\d),(?=\d{3}(?:[^\d]|$))/g, '')
    .replace(/\s+/g, '')
}

function money(x: number) {
  return (x < 0 ? '−' : '') + '¥' + Math.abs(x).toFixed(2)
}
const cents = (v: number) => Math.round((v + Math.sign(v) * 1e-9) * 100) / 100
function compute(
  q: BaseQuote,
  claimed: number | null = null,
): Economics | null {
  const { price, cost, minutes, rate } = q
  if (
    ![price, cost, minutes, rate].every(
      (x) => Number.isFinite(x) && x >= 0 && x <= 1e7,
    )
  )
    return null
  const base = cost + (minutes * rate) / 60
  const balance = cents(price - base)
  const breakEven = Math.ceil((base - 1e-9) * 100) / 100
  const maxMinutes =
    rate > 0 && price >= cost
      ? Math.floor(((price - cost) * 600) / rate + 1e-7) / 10
      : null
  return { price, cost, minutes, rate, balance, breakEven, maxMinutes, claimed }
}

// Only parse dimensioned, labelled figures or an unambiguous per-unit equation.
// Never evaluate model text or fill gaps from the user's separate calculator.
const decimal = String.raw`\d{1,8}(?:\.\d{1,6})?(?![\d.%]|[~至到–—]\d)`
const connector = String.raw`(?:\([^()]{0,32}\))?(?:每单|每次|暂按|假定|约为|计为|预估|暂定|设为|约|按|为|是|共|=|:|人民币|计){0,3}`
const amount =
  '¥?(' + decimal + ')(?!万|千|百|美元|美金|%|折|元?至|元?[~–—]|元?-¥?[0-9])'
function unique(values: number[]): number | null {
  return values.length === 1 ? values[0] : null
}
function amounts(text: string, pattern: string) {
  return [
    ...new Set(
      Array.from(text.matchAll(new RegExp(pattern, 'gu')), (m) => Number(m[1])),
    ),
  ]
}
function parseClaim(text: string) {
  const explicit =
    /(?:剩余金额|结余|余额|净利(?:润)?|利润|净赚|毛利|净剩|盈余|还剩|可剩|剩余|赚得|亏损|亏了|亏)(?:约为|估算|约|为|是|:|=)?([¥+-]*)(\d{1,8}(?:\.\d+)?)(?![.\d%万千]|元?[-+×*÷/])/g
  const claims = Array.from(
    text.matchAll(explicit),
    (m) => (m[0].includes('亏') || m[1].includes('-') ? -1 : 1) * Number(m[2]),
  )
  if (claims.length) return unique([...new Set(claims)])
  // A single "=" may describe labour cost only. Require a full subtraction or a chain.
  const terms = text.split(/[。;，,]/)
  for (const term of terms.reverse()) {
    const last = term.match(/=([¥+-]*)(\d{1,8}(?:\.\d+)?)(?:元)?(?:$|\()/)
    if (
      last &&
      term.split('=').length >= 2 &&
      term.slice(0, term.lastIndexOf('=')).split('-').length >= 3
    )
      return (last[1].includes('-') ? -1 : 1) * Number(last[2])
  }
  return null
}

export function parseEconomics(input?: string): Economics | null {
  if (!input || input.length > 3000) return null
  const t = clean(input)
    .replace(
      /(\d{1,4})小时(\d{1,2})分(?:钟)?/g,
      (_, h, m) => String(Number(h) * 60 + Number(m)) + '分钟',
    )
    .split(
      /(?:若|如果|否则|改报|降为|降到|降至|降价|无人接受|无人愿付|没人接受|保本工时|保本时间|保本时长|工时上限|备选方案|方案二|调整后|敏感性)/,
      1,
    )[0]
  if (
    !t ||
    /[$€£]|英镑|欧元|美元|日元|港币|台币|新币|元[/每](?:秒|月|年|天|周)|\d(?:欧|英镑|美元|美分|美金|港元|人民币以外)|\b(?:USD|EUR|GBP)\b|人民币以外|美金|月费|年费|每月收费|每周收费|月订阅|每年收费|(?:月|年)价|(?:日|月|年)薪(?:按|约|为)?\d+元\s*[-×*]/i.test(
      t,
    )
  )
    return null
  const prices = amounts(
    t,
    '(?:每单收入|每单收费|每单报价|每次收费|试单价格?|客单价|(?<!小时|分钟)单价|试报价|报价|定价|试收|售价|每份收费|每次收入|单次收费|单笔收入|每单售价)' +
      connector +
      amount,
  )
  const costs = amounts(
    t,
    '(?:直接(?:变动)?(?:成本|支出|费用|开销)|单次直接成本|物料成本|材料成本|现金支出|耗材费|外付成本|单笔直接支出)' +
      connector +
      amount,
  )
  if (!costs.length)
    costs.push(...amounts(t, '(?<![0-9.~-])' + amount + '元(?:直接)?成本'))
  if (
    !costs.length &&
    /(?:直接(?:成本|支出)(?:为|是|:)?(?:零|无|免费)|-0元成本)(?=$|[，,。;、(=\-])/.test(
      t,
    )
  )
    costs.push(0)
  const times = new Set<number>()
  const duration =
    '(' + decimal + ')(分钟|小时|时(?!薪)|分(?!钱|钟)|h|min)(?![-~至到–—][0-9])'
  const multiplier = '(?:[xX*×✕])'
  const rateUnit = '(?:元|块)?(?:/|每)(小时|时|h|分钟|分|min)'
  const hourly = (n: string, u?: string) =>
    Number((Number(n) * (u && /^(?:分钟|分|min)$/.test(u) ? 60 : 1)).toFixed(6))
  const addTime = (n: string, u: string) =>
    times.add(
      Number((Number(n) * (/^(?:小时|时|h)$/.test(u) ? 60 : 1)).toFixed(6)),
    )
  for (const a of t.matchAll(
    new RegExp(
      '(?:工时|耗时|人工用时|用时|人工|时长|交付时间|劳动时间|时间成本|每单需|投入时间)' +
        connector +
        duration,
      'gu',
    ),
  ))
    addTime(a[1], a[2])
  const rates = new Set(
    amounts(
      t,
      '(?:时薪|小时单价|小时工资|每小时工资|每小时时间成本|每小时人工费|每小时收费|人工每小时|每小时按|每小时成本|(?<!元)每小时)' +
        connector +
        amount,
    ),
  )
  for (const n of amounts(
    t,
    '(?:(?<!元)每分钟(?:的)?(?:人工费|人工成本|成本|工价|计费|工资|收费|计|按)?|分钟单价)' +
      connector +
      amount,
  )) {
    rates.add(hourly(String(n), '分钟'))
  }
  // A rate per minute is converted to an hourly figure exactly once. Keep
  // both units if independently stated so disagreements fail closed.
  for (const m of t.matchAll(
    new RegExp('(?<![\\d.~-])' + amount + rateUnit, 'gu'),
  )) {
    rates.add(hourly(m[1], m[2]))
  }
  const eq = new RegExp(
    '(?<![\\d.~-])' +
      duration +
      '(?:/60|÷60)?\\)?' +
      multiplier +
      amount +
      '(?:' +
      rateUnit +
      ')?',
    'gu',
  )
  for (const m of t.matchAll(eq)) {
    addTime(m[1], m[2])
    if (m[4] || /小时|时|h/.test(m[2]) || /[÷/]60/.test(m[0]))
      rates.add(hourly(m[3], m[4]))
  }
  // 65 元 − 5 元 − (30 分钟 ÷ 60) × 40 元/小时
  const equation = t.match(
    new RegExp(
      '(?:^|假设|报价|单价|单笔收入|每单收入|[,:;=])¥?(' +
        decimal +
        ')元?-¥?(' +
        decimal +
        ')元?-\\(?' +
        duration +
        '(?:[/÷]60)?\\)?' +
        multiplier +
        '¥?(' +
        decimal +
        ')(?:' +
        rateUnit +
        ')?',
    ),
  )
  if (
    equation &&
    (equation[6] || /小时|时|h/.test(equation[4]) || /[/÷]60/.test(equation[0]))
  ) {
    prices.push(Number(equation[1]))
    costs.push(Number(equation[2]))
    addTime(equation[3], equation[4])
    rates.add(hourly(equation[5], equation[6]))
  }
  const price = unique([...new Set(prices)]),
    cost = unique([...new Set(costs)]),
    minutes = unique([...times]),
    rate = unique([...rates])
  if (price === null || cost === null || minutes === null || rate === null)
    return null
  return compute({ price, cost, minutes, rate }, parseClaim(t))
}

export function economicLine(q: Economics) {
  const unit =
    money(q.price) +
    ' − ' +
    money(q.cost) +
    ' − ' +
    q.minutes +
    ' 分钟 × ' +
    money(q.rate) +
    '/小时 ÷ 60 = ' +
    money(q.balance)
  return (
    unit +
    '。保本价 ' +
    money(q.breakEven) +
    (q.maxMinutes !== null
      ? '，现价最多用时 ' + q.maxMinutes + ' 分钟。'
      : '。')
  )
}

const cn = '零一二三四五六七八九'
function numberValue(raw: string) {
  if (raw === '半') return 0.5
  if (/^\d+(?:\.\d+)?$/.test(raw)) return Number(raw)
  const txt = raw.replaceAll('两', '二')
  if (!/[十百千]/.test(txt))
    return Number([...txt].map((x) => cn.indexOf(x)).join(''))
  let n = 0,
    last = 0
  for (const c of txt) {
    const scale = ({ 十: 10, 百: 100, 千: 1000 } as Record<string, number>)[c]
    if (scale) {
      n += (last || 1) * scale
      last = 0
    } else last = cn.indexOf(c)
  }
  return n + last
}
// Compare a quantity and its unit, never a bare "5" to "50" or orders to money.
// A hit means only that a magnitude also appears in the supplied material.
function numbers(text: string) {
  const t = clean(text)
    .replace(/(?:clip-)?\b[a-f0-9]{8}-[a-f0-9-]{27,}\b/gi, ' ')
    .replace(/(?:¥|人民币)(\d+(?:\.\d+)?)(?![\d.万亿千百元])/g, '$1元')
  const rx =
    /(?:¥|人民币)?(?:\d+(?:\.\d+)?(?:[-~–—至到]\d+(?:\.\d+)?)?|[零一二两三四五六七八九十百千]+|半)(?:万?元|块钱|分钟|小时|秒钟?|天|周|个月|年|%|岁|倍|成(?!交|本|员|为|功)|单(?!价|位|独|纯|项|词)|次|件|人(?!工|力|时)|家|份|笔|张|条|个|名|套|间|辆|封|位|吨|公斤|千克|公里|台|笔|万)/g
  const result = []
  for (const m of t.matchAll(rx)) {
    const v = m[0],
      unit =
        v.match(
          /(?:万元|元|块钱|分钟|小时|秒钟?|个月|公斤|千克|公里|.)$/,
        )?.[0] || ''
    const raw = v.slice(0, -unit.length).replace(/^(?:¥|人民币)/, '')
    const canon = (
      {
        小时: ['分钟', 60],
        秒: ['分钟', 1 / 60],
        秒钟: ['分钟', 1 / 60],
        万元: ['元', 10000],
        块钱: ['元', 1],
        成: ['%', 10],
      } as Record<string, [string, number]>
    )[unit]
    const id =
      raw
        .split(/[-~–—至到]/)
        .map((x) => Number((numberValue(x) * (canon?.[1] || 1)).toFixed(6)))
        .join('~') + (canon?.[0] || unit)
    result.push({ text: v, id })
  }
  return result
}
function snippets(text: string) {
  return clean(text)
    .split(/[。；;！!？?]/)
    .filter(Boolean)
}
function evidenceAudit(
  s: Study,
  refs: Study['refs'],
  flag: (v: AuditFlag) => void,
) {
  const a = s.ai
  const excluded = new Set<number>()
  if (!a) return excluded
  const user = [s.input.pain, s.input.who, s.input.res].join('。')
  const input = clean(user)
  const citationText = (x: string) =>
    x.replace(/[，、,:：;；“”‘’「」"'（）()。]/g, '').toLowerCase()
  // Numbering is the immutable order sent to the model. Never use usedIds
  // order: the model is allowed to compare the submitted items out of order.
  const sources = refs.map((x) => {
    // A page excerpt is independent of the search model's paraphrase. Only
    // read it as additional material for sources marked as matched by the
    // page reader. Imported/manual notes retain the existing fragment check.
    const text = clean(
      x.name +
        '。' +
        x.desc +
        (onlineReport(s) && hasExcerpt(x) ? '。' + x.quote : ''),
    )
    return {
      index: s.refs.indexOf(x) + 1,
      name: clean(x.name),
      text: citationText(text),
      values: new Set(numbers(text).map((v) => v.id)),
    }
  })
  const mentioned = new Set<number>()
  const markers = (text: string) =>
    Array.from(
      text.matchAll(/[\[【](?:S|来源|参考|资料)?(\d{1,3})[\]】]/gi),
      (m) => Number(m[1]),
    )
  const selfValues = new Set(numbers(user).map((x) => x.id))
  const self =
    /自述|本人称|你(?:提到|说|称|表示|描述)|您(?:提到|说|称|表示|描述)|原话|据(?:你|您|用户)|用户(?:提到|称|表示|说|描述)|输入(?:中)?提到/
  const planWords =
    /假设|若|如果|是否|能否|待(?:实测|确认|验证)|建议|试报价|试收|拟定|预计|目标是|暂按|示例|举例|尚无|尚缺|缺口|待填|假如|试点|测试目标|验收目标|先访谈|再试|例如|试算|可尝试|测试价|需要验证|试验|计划/
  const asserted =
    /平均|每(?:月|天|周|年|单)|(?:上|近|过去|本)(?:月|周|年)|损失|导致|实际|返工|流失|目前|现有|市场|普遍|通常|统计|现状|行业|研究(?:称|表明)|数据(?:显示|表明)|来源(?:称|显示|提到)|资料(?:称|提到|显示)|据报道|统计|已(?:经|有|知|付|成交|消耗|节省)|占比|高达|日薪|时薪为|合计|共计|固定为|耗时|约为|达到/
  const fields = [
    ['问题', a.problem],
    ['判断', a.verdict],
    ['目标人群', a.customer],
    ['来源解读', a.adaptation],
    ['风险', a.risks],
    ['试算', a.economics],
    ['交付', a.offer],
    ['渠道', a.channel],
    ['私信', a.pitch],
    ['验证', a.validation],
    ...(a.steps ?? []).map((x) => ['行动', x]),
  ] as const
  for (const [field, part] of fields) {
    if (!part || !field) continue
    for (const sentence of snippets(part)) {
      const indexes = [...new Set(markers(sentence))]
      let listed = indexes.length === 1 ? indexes : []
      for (const index of indexes) {
        if (sources.some((x) => x.index === index)) mentioned.add(index)
        else
          flag({
            code: 'missing-reference',
            field,
            note:
              '正文的 [' +
              index +
              '] 没有对应的已引用资料。请核实编号后再使用这段说法。',
            excerpt: sentence,
          })
      }
      const spans = sentence
        .replace(/[“「『‘"][^”」』’"]{2,80}[”」』’"]/g, (q) =>
          q.replace(/,/g, '，'),
        )
        .split(',')
      for (const clause of spans) {
        if (!clause) continue
        const local = markers(clause)
        if (local.length > 0) listed = local
        const specific = listed.length > 0
        const scope = specific
          ? sources.filter((item) => listed.includes(item.index))
          : sources
        const cite = specific ? listed.map((i) => '[' + i + ']').join('') : ''
        if (
          field === '来源解读' &&
          specific &&
          /(?:无关|不相关|不适用|相关性低|应排除|无法借鉴)/.test(clause) &&
          !/并非|并不|并非完全/.test(clause)
        ) {
          for (const item of scope) {
            excluded.add(item.index)
            flag({
              code: 'excluded',
              field: '[' + item.index + '] ' + item.name,
              note: '模型认为这项材料适用性有限。请勿把排除理由作为需求或效果的佐证。',
              excerpt: clause,
            })
          }
        }
        const attributed = self.test(clause)
        const proposed =
          planWords.test(clause) ||
          /规避方式|防范措施|应对方式|对策|可以先|尚未实测|需要实测|假设[:：]|改为|假设是/.test(
            sentence,
          ) ||
          /^(?:若|如果|假设|示例|计划|建议|当|先试|例如)/.test(sentence)
        const quoted = clause.matchAll(/[“「『‘"]([^”」』’"]{2,80})[”」』’"]/g)
        for (const q of quoted) {
          const lead = clause.slice(0, q.index)
          if (
            attributed &&
            !proposed &&
            !citationText(input).includes(citationText(q[1]))
          ) {
            flag({
              code: 'quote',
              field,
              note:
                '“' +
                q[1] +
                '”在输入中未逐字出现。请与本人核对后再作为原话使用。',
              excerpt: clause,
            })
          } else if (
            (field === '来源解读' || specific) &&
            !proposed &&
            !scope.some((v) => v.text.includes(citationText(q[1]))) &&
            (specific || !input.includes(q[1])) &&
            (specific ||
              /(?:借鉴|功能|原文|提供|支持|自带|沿用|摘要|直接引|引自|采用|显示|可复用|案例|记录|具备)/.test(
                clause,
              )) &&
            !/(?:改为|改成|改用|做成|示例|比如|转为|复用为|拆解为|转成|可以做|拟用|设计为|改写|调整为|抽象为)/.test(
              lead,
            )
          ) {
            flag({
              code: 'source-quote',
              field: field + cite,
              note:
                '“' +
                q[1] +
                '”未在引用简介逐字出现。核对原文，区分编辑建议和来源提供的功能。',
              excerpt: clause,
            })
          }
        }
        const futureAction = ['私信', '行动', '交付', '渠道', '验证'].includes(
          field,
        )
        const economicsFact =
          field === '试算' &&
          !planWords.test(clause) &&
          /(?:行业|市场|日薪|平均|调查|报告|统计)/.test(clause)
        const assertive =
          attributed ||
          economicsFact ||
          (!proposed &&
            (field === '问题' ||
              (specific && field === '来源解读') ||
              (asserted.test(clause) &&
                (!futureAction ||
                  /行业|流失|据(?:统计|调查)|研究(?:称|表明)|平均|已(?:经|有|知|付|成交|消耗|节省)|普遍|数据(?:显示|表明)/.test(
                    clause,
                  ))) ||
              (field === '目标人群' && /岁/.test(clause))))
        if (assertive && (field !== '试算' || economicsFact || attributed)) {
          const absent = numbers(clause)
            .filter((x) => {
              if (attributed) return !selfValues.has(x.id)
              if (!specific && selfValues.has(x.id)) return false
              return !scope.some((v) => v.values.has(x.id))
            })
            .filter(
              (x) =>
                !/^(?:一|1)(?:家|份|单|个|位|名|条|件|张|次)$/.test(x.text),
            )
          if (absent.length) {
            const words = [...new Set(absent.map((x) => x.text))].join('、')
            flag({
              code: attributed ? 'attribution' : 'quantity',
              field: attributed ? field : field + cite,
              note:
                words +
                (attributed
                  ? '未在用户输入中找到对应数值。不要写成用户自述。'
                  : specific
                    ? '未在这里标注的引用摘要中找到对应数值。请检查是否引用错了材料。'
                    : '没有在输入或引用简介中找到对应数值。仅作假设，请实测。'),
              excerpt: clause,
            })
          }
        }
        if (
          !proposed &&
          /(?:愿意?|肯|愿为)[^，。;]{0,18}(?:付费|买单|掏钱|支付)|(?:已支付|已付款|已经成交|已有订单)/.test(
            clause,
          ) &&
          !/(?:不愿|意愿|未必|谁会|验证|询问|担心|缺乏|缺少|不清楚|问过|想知道|支付意愿|不代表|不说明|没有|假设|尚未|并非|未表示|试试)/.test(
            clause,
          ) &&
          !input.includes(clause) &&
          !/(?:待确认|核实|不等于|未证实|不能|别把|无需|已否认)/.test(sentence)
        ) {
          flag({
            code: 'payment',
            field,
            note: '口头兴趣和付款要分开记录。请确认谁真的承诺付费，有没有成交凭据。',
            excerpt: clause,
          })
        }
      }
    }
  }
  // Legacy reports sometimes named the sources directly instead of using
  // numbered citations. Opaque lists alone are insufficient attribution.
  if (mentioned.size > 0) {
    for (const r of sources) {
      if (!mentioned.has(r.index))
        flag({
          code: 'unlinked',
          field: '[' + r.index + '] ' + r.name,
          note: '模型列出了这项资料，正文未标出对应编号。无法确认它支持了哪一条判断。',
        })
    }
  } else if (
    sources.length &&
    !sources.some((r) => r.name && clean(a.adaptation ?? '').includes(r.name))
  ) {
    flag({
      code: 'unlinked',
      field: '来源解读',
      note: '正文没有可追溯的资料编号或名称。先查原文，确认每个关键判断分别依据哪项材料。',
    })
  }
  const buyer =
    /我(?:们|家|自己)?(?:在|要|负责|打算|想|主要|专门|经营|做|靠|平时|经常|准备|是|需|需要|店里|帮){0,4}(?:进货|采购|收购|回收|收二手|买入|买家|购入|收货|求购|买进|承租|租用)|(?:报|询|估|核)个?收购价|进货成本/
  const vendor =
    /我(?:们|家|自己)?(?:在|要|负责|想|是|做|靠|专门){0,4}(?:卖家|出售|卖出|卖货|销售|供货|供应商|出租|转卖)/
  const sellerPays =
    /(?:付款|付费|决策|出钱|买单)[^。；，]{0,12}(?:卖家|卖方|供货商|出售者|房东|供应商|出租方)|(?:卖家|卖方|供应商|房东|出售者|出租方)[^。；，]{0,15}(?:付费|买单|出钱)/
  const buyerPays =
    /(?:付款|付费|决策|出钱)[^。；，]{0,12}(?:买家|买方|收购方|采购员|采购方|租户|租客)/
  const who = a.customer + '。' + a.offer
  if (
    (buyer.test(input) && sellerPays.test(who) && !sellerPays.test(input)) ||
    (vendor.test(input) && buyerPays.test(who) && !buyerPays.test(input))
  ) {
    flag({
      code: 'payer',
      field: '付费人',
      note: '输入与方案分别涉及交易两端。先确认谁遇到问题、谁省时、谁有权付款，再决定向谁试报价格。',
      excerpt: a.customer,
    })
  }
  return excluded
}

// Check the model's fallback advice separately from the initial quote.
// A profitable base case may still lead to a loss at the stated time limit.
function auditScenarios(
  plan: NonNullable<Study['ai']>,
  model: Economics,
  flag: (f: AuditFlag) => void,
) {
  const { price, minutes, rate, cost, maxMinutes } = model
  const texts = [
    plan.economics,
    plan.verdict,
    plan.offer,
    plan.validation,
    plan.risks,
    ...(plan.steps ?? []),
  ]
  const overTime =
    /(?:工时|交付时间|耗时|用时|操作时间|时长|每单|单次|单笔|每次)(?:一旦|若|如|实际|平均|仍|总计|持续|累计|交付|处理|操作|加工){0,3}(?:超出|超过了?|超|多于|大于|达到|高于|>=?|≥)(\d+(?:\.\d+)?)(分钟|小时|分|h|min)/
  const statedLimit =
    /(?:保本(?:所需)?(?:工时|用时|时长|时间|线|点)|盈亏平衡(?:工时|时间|点)|工时上限)(?:约为|为|是|约|=|:)?(\d+(?:\.\d+)?)(分钟|小时|分|h|min)/
  const loses =
    /(?:结余|利润|余额|净利|盈余)(?:就|将|即|会|可能|已|变为|为|是|约|大约)*(?:≤0|<=?0|=0|(?:低于|降至|小于|不超过|不足)0|非正|零|负|不再为正)|(?:即|就|会|开始|产生|则|将|转为|已)(?:会|有|出现|开始)?(?:亏损|亏钱|倒贴|不赚钱|无结余|不保本)/
  const cut =
    /(?<!结余|余额|工时|耗时|成本|时间|利润|费率|时薪|时长)(?:降价|打折|降至|降为|降到|降单价|下调价格|调低单价|降低报价|降低价格|减价|半价|降售价|下调单价|降报价|改收|改报)(?:至|为|到)?(?:¥?(\d+(?:\.\d+)?)元?)?/
  const negation =
    /(?:不再|不要|不建议|不宜|不应|禁止|不能|切忌|不可|避免|别|不|勿|停止|不允许|不得)(?:直接|继续|随便|贸然|盲目|考虑|再)*$/
  const toMinutes = (match: RegExpMatchArray) =>
    Number(match[1]) * (/^(?:小时|h)$/.test(match[2]) ? 60 : 1)
  for (const field of texts) {
    if (!field) continue
    for (const line of clean(field).split(/[。！？!?]/)) {
      const threshold = line.match(overTime)
      const stated = line.match(statedLimit)
      const over = threshold ? toMinutes(threshold) : null
      const claim = stated ? toMinutes(stated) : over
      const saysLoss = loses.test(line)
      if (maxMinutes !== null && claim !== null && (stated || saysLoss)) {
        const at = compute({ ...model, minutes: claim })
        // "After N minutes we lose money" may be true even if loss
        // actually starts earlier. An explicit break-even time is exact.
        if (
          at &&
          (stated ? Math.abs(claim - maxMinutes) > 0.100001 : at.balance > 0)
        ) {
          flag({
            code: 'arithmetic',
            field: '保本工时',
            note:
              '按原报价，做 ' +
              claim +
              ' 分钟的单笔结余为 ' +
              money(at.balance) +
              '。按现有成本最多可用 ' +
              maxMinutes +
              ' 分钟，请按这个上限核对报价。',
            excerpt: line.slice(
              Math.max(0, (stated?.index ?? threshold?.index ?? 0) - 12),
            ),
          })
        }
      }
      const recommendation = line.match(cut)
      if (!recommendation || negation.test(line.slice(0, recommendation.index)))
        continue
      const lowerPrice = recommendation[1]
        ? Number(recommendation[1])
        : recommendation[0] === '半价'
          ? price / 2
          : null
      if (lowerPrice !== null && lowerPrice >= price) continue
      const atMinutes = over ?? minutes
      const at = compute({ ...model, minutes: atMinutes })
      const after =
        lowerPrice === null
          ? null
          : compute({ ...model, price: lowerPrice, minutes: atMinutes })
      const trigger =
        model.balance <= 0 ||
        (at && at.balance <= 0) ||
        (after && after.balance <= 0) ||
        saysLoss
      if (!trigger) continue
      const projection =
        after && after.balance <= 0
          ? '按 ' +
            atMinutes +
            ' 分钟测算，降至 ' +
            money(after.price) +
            ' 时每单结余 ' +
            money(after.balance) +
            '。'
          : ''
      flag({
        code: 'discount',
        field: '报价建议',
        note:
          projection +
          '成本不变时继续降价会压低结余。先缩小交付范围、复测工时，再决定报价。',
        excerpt: line.slice(Math.max(0, (recommendation.index ?? 0) - 58)),
      })
    }
  }
}

export function audit(s: Study): Check {
  const a = s.ai
  const flags: AuditFlag[] = []
  const flag = (v: AuditFlag) => {
    if (
      flags.some(
        (f) => f.code === v.code && f.field === v.field && f.note === v.note,
      )
    )
      return
    const note = v.note.slice(0, 400)
    if (v.excerpt) {
      const short = v.excerpt.replace(
        /(?:clip-)?[a-f0-9]{8}-[a-f0-9-]{27,}/gi,
        '所选来源',
      )
      flags.push({
        ...v,
        note,
        excerpt: short.length > 108 ? short.slice(0, 107) + '…' : short,
      })
    } else flags.push({ ...v, note })
  }
  const model = parseEconomics(a?.economics)
  const manual = s.price > 0 ? compute(s) : null
  const primary = a ? model : manual
  if (primary && primary.balance <= 0) {
    const note =
      primary.balance === 0
        ? '测算至多保本，未覆盖获客、返工和税费。'
        : '每单预计亏 ' + money(-primary.balance) + '。'
    flag({
      code: 'margin',
      field: a ? '模型试算' : '手动试算',
      note:
        note +
        '当前假设下保本价约 ' +
        money(primary.breakEven) +
        '。先缩小范围或减少工时。',
    })
  }
  if (a && model) auditScenarios(a, model, flag)
  if (primary && primary.balance > 0 && (!primary.rate || !primary.minutes))
    flag({
      code: 'labor',
      field: a ? '模型试算' : '手动试算',
      note: '工时或时薪为零。请实际计时并考虑自己的时间成本，再判断能否持续。',
    })
  if (a && model) {
    // Compare only explicit per-order quotes. Deposits, budgets and bundles
    // are non-comparable and should not force a price change.
    const quote =
      /(?:每单(?:售价|试收|报价|收费|收取)?|每次(?:收取|收费|报价)|试单价|试报价|单价)(?:为|约|按|:)?¥?(\d+(?:\.\d+)?)元(?![-~至到—–/])/g
    for (const text of [a.offer, a.validation, a.pitch, ...(a.steps ?? [])]) {
      if (!text) continue
      for (const line of snippets(text)) {
        if (
          /订金|定金|预付|改报|改为|试探|区间|上限|返还|退费|多档|暂缓|停止|若|如果/.test(
            line,
          )
        )
          continue
        const inconsistent = Array.from(line.matchAll(quote), (m) =>
          Number(m[1]),
        ).find((price) => price !== model.price)
        if (inconsistent !== undefined) {
          flag({
            code: 'price',
            field: '试单报价',
            note:
              '方案还出现 ' +
              money(inconsistent) +
              ' 的单价，与试算中的 ' +
              money(model.price) +
              ' 不同。确认交付范围一致后再报价。',
            excerpt: line,
          })
        }
      }
    }
  }
  if (a && !model)
    flag({
      code: 'missing-economics',
      field: '模型试算',
      note: '没有读出一组完整且唯一的单价、直接成本、工时和时薪。请在「试算成本」中另填，暂不采用模型的盈利数字。',
    })
  if (
    model &&
    model.claimed !== null &&
    Math.abs(model.balance - model.claimed) >= 0.009
  ) {
    flag({
      code: 'arithmetic',
      field: '模型试算',
      note:
        '模型列出的结余 ' +
        money(model.claimed) +
        ' 与本机复算 ' +
        money(model.balance) +
        ' 不符。请先核对单位和成本口径。',
    })
  }
  const refs = s.refs.map((r, index) => {
    const original = r.grade
    const grade: Grade =
      original === 'direct' || original === 'adjacent' || original === 'manual'
        ? original
        : /手动|手工|经你选择/.test(r.why || '')
          ? 'manual'
          : 'unknown'
    return {
      id: r.id,
      name: r.name,
      index: index + 1,
      grade,
      used: !a || (a.usedIds ?? []).includes(r.id),
    }
  })
  const consulted = refs.filter((x) => x.used)
  const selected = consulted.map((v) => s.refs[v.index - 1])
  const excluded = evidenceAudit(s, selected, flag)
  for (const r of consulted) {
    const source = s.refs[r.index - 1]
    if (
      source.quote &&
      !(onlineReport(s) && hasExcerpt(source)) &&
      !(source.name + ' ' + source.desc).includes(source.quote)
    ) {
      excluded.add(r.index)
      flag({
        code: 'fragment',
        field: '[' + r.index + '] ' + r.name,
        note: '摘录与当前资料库的标题和摘要对不上。请查看原文，核对后再使用。',
        excerpt: source.quote,
      })
    }
  }
  const direct = consulted.filter(
    (v) => v.grade === 'direct' && !excluded.has(v.index),
  ).length
  const cited = a ? '模型标注' : '纳入草案'
  const evidence =
    cited +
    ' ' +
    consulted.length +
    ' 条资料，其中 ' +
    direct +
    ' 条为直接候选。' +
    (excluded.size ? '有 ' + excluded.size + ' 条适用性或摘录存疑。' : '') +
    '资料库摘要不能证明付款意愿。'
  if (a && a.usedIds?.some((id) => !refs.some((r) => r.id === id))) {
    flag({
      code: 'missing-reference',
      field: '引用',
      note: '模型引用的部分编号无法在当前资料中找到。相关结论缺失依据，先恢复原引用。',
    })
  }
  if (!consulted.length)
    flag({
      code: 'no-evidence',
      field: '引用',
      note: '当前没有可以核对的资料。先补谁在做、卡在哪一步、原来怎么办。',
    })
  else {
    if (!direct)
      flag({
        code: 'indirect',
        field: '适用范围',
        note: '缺少适用的直接候选。先看原文是否覆盖同一对象和关键操作，再决定可借用哪一步。',
      })
    const sites = new Set<string>()
    for (const r of consulted) {
      const row = s.refs[r.index - 1]
      let host = ''
      try {
        const url = new URL(row.url)
        if (/^https?:$/.test(url.protocol) && !url.username && !url.password) {
          host = url.hostname.toLowerCase().replace(/^www\./, '')
          sites.add(host)
        }
      } catch {
        // A malformed original link is reported below.
      }
      const field = '[' + r.index + '] ' + r.name
      if (r.grade === 'adjacent')
        flag({
          code: 'adjacent',
          field,
          note: '仅能参考相邻场景的一种做法，不能推断当前行业也有相同需求。',
        })
      if (r.grade === 'manual')
        flag({
          code: 'manual',
          field,
          note:
            row.kind === 'method'
              ? '通用方法只用于设计试验。该材料未提供行业需求、价格或效果的证据。'
              : '这是自选资料。请核实是否覆盖问题中的关键动作。',
        })
      if (
        /只有标题|仅核对标题|只索引帖子标题|未读取全文|仅有题录/.test(
          row.limit || '',
        ) ||
        row.desc.trim() === row.name.trim()
      )
        flag({
          code: 'title',
          field,
          note: '材料只覆盖标题或摘要。请查阅原文，不能据此判断效果和成交。',
        })
      if (!row.desc.trim() || !host)
        flag({
          code: 'untraceable',
          field,
          note: '缺少可核对的摘要或原链接，请补充出处。',
        })
    }
    if (consulted.length === 1 || sites.size === 1)
      flag({
        code: 'single-source',
        field: '独立验证',
        note:
          consulted.length === 1
            ? '只用了一条资料。请再核对另一项独立来源或请真实使用者复现。'
            : '几条资料来自同一网站。确认它们是否基于不同的原始记录。',
      })
  }
  const present = new Set(flags.map((f) => f.code))
  const stop = [
    'missing-reference',
    'margin',
    'no-evidence',
    'arithmetic',
  ].some((code) => present.has(code))
  const level = stop ? 'stop' : flags.length ? 'review' : 'test'
  let headline = '可做小样，先验证真实需求'
  if (present.has('margin')) headline = '先暂停当前报价'
  else if (present.has('arithmetic')) headline = '先纠正试算'
  else if (present.has('no-evidence')) headline = '先补充直接依据'
  else if (stop || present.has('fragment')) headline = '先核实引用'
  else if (
    ['quote', 'attribution', 'quantity', 'payment', 'source-quote'].some(
      (code) => present.has(code),
    )
  )
    headline = '先查清缺少依据的说法'
  else if (!direct) headline = '先核对适用场景'
  else if (present.has('discount')) headline = '先核算降价后的成本'
  else if (flags.length) headline = '先确认关键假设'
  return { level, headline, flags, model, manual, refs, evidence }
}

export function auditLines(s: Study): string[] {
  const result = audit(s)
  const lines = [result.headline, result.evidence]
  if (result.model) lines.push('按模型假设复算　' + economicLine(result.model))
  if (result.manual)
    lines.push('按工作区假设复算　' + economicLine(result.manual))
  for (const f of result.flags)
    lines.push(
      f.field +
        '　' +
        f.note +
        (f.excerpt ? '　待核片段「' + f.excerpt + '」' : ''),
    )
  lines.push(
    '仅检查输入、引用摘要和明确的试算字段。未核实全文、用户付费或实际利润。',
  )
  return lines
}
