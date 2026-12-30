import { containsKey } from './utils'
import schema from '../data/case.schema.json'
import labels from '../data/labels.zh-CN.json'
import type { Case, Claim } from './types'

// A local syntax check, not DNS resolution or evidence of access. No URL here
// is fetched by our server. Only publicly useful identifier parameters pass.
export function safeUrl(input: string): boolean {
  if (
    typeof input !== 'string' ||
    input.length > 2048 ||
    containsKey(input) ||
    !/^https:\/\/[^/?#@]+(?:[/?#]|$)/i.test(input) ||
    /[\s\\\x00-\x1f\x7f]/u.test(input)
  )
    return false
  try {
    const url = new URL(input)
    const host = url.hostname
    if (
      url.protocol !== 'https:' ||
      url.username ||
      url.password ||
      url.port ||
      containsKey(host) ||
      host.length > 253
    )
      return false
    // URL canonicalizes non-decimal IPv4. Require a conventional DNS name
    // with an alphabetic TLD, ruling out IP literals and local single labels.
    if (
      !/\.(?:[a-z]{2,63}|xn--[a-z0-9-]{2,59})$/.test(host) ||
      host.split('.').some((s) => !/^(?!-)[a-z0-9-]{1,63}(?<!-)$/.test(s))
    )
      return false
    if (
      /(?:^|\.)(?:localhost|local|localdomain|internal|intranet|corp|onion|lan|home|arpa|nip\.io|sslip\.io|localtest\.me|lvh\.me|xip\.io|localhost\.direct|localhost\.run|localhost\.localdomain)$/.test(
        host,
      )
    )
      return false
    if (/^(?:localhost|metadata|loopback|intranet)\./.test(host)) return false
    const seen = new Set<string>()
    for (const [name, value] of url.searchParams) {
      if (
        seen.has(name) ||
        !/^(?:id|v|t|list|page|p|start|index|lang|item|article|story|post|video_id|post_id)$/i.test(
          name,
        ) ||
        !/^[a-z0-9_.:-]{1,128}$/i.test(value) ||
        containsKey(value) ||
        /^(?:sk-|eyJ)/.test(value)
      )
        return false
      seen.add(name)
    }
    const path = decodeURIComponent(url.pathname + url.hash)
    if (containsKey(path)) return false
    return !/[\x00-\x1f\x7f\\?&=]|%[0-9a-f]{2}|(?:^|[/#])(?:access_token|api[_-]?key|password|token|secret|session|private[_-]?key)(?:[/:]|$)/i.test(
      path,
    )
  } catch {
    return false
  }
}

// Interpret only keywords in the bundled schema. No schema, pattern, field
// path or executable code is accepted from an import.
type Rule = {
  type?: string
  properties?: Record<string, Rule>
  required?: string[]
  additionalProperties?: boolean
  minItems?: number
  maxItems?: number
  uniqueItems?: boolean
  items?: Rule
  pattern?: string
  minLength?: number
  maxLength?: number
  minimum?: number
  maximum?: number
  const?: unknown
  enum?: unknown[]
  anyOf?: Rule[]
}
function reject(path: string, message: string): never {
  throw new Error(path + ' ' + message)
}
function shape(x: unknown, r: Rule, path: string) {
  if (r.anyOf) {
    // In v1 the sole union is metric object | null. Keep the exact field
    // error from the applicable branch instead of reporting a union error.
    const rule = r.anyOf.find(
      (option) => option.type === (x === null ? 'null' : 'object'),
    )
    if (!rule) reject(path, '结构不支持')
    shape(x, rule, path)
    return
  }
  if (Object.hasOwn(r, 'const') && x !== r.const) reject(path, '需要版本 1')
  if (r.enum && !r.enum.includes(x))
    reject(path, '选项应为 ' + r.enum.join(' / '))
  switch (r.type) {
    case 'null':
      if (x !== null) reject(path, '需要 null')
      break
    case 'object': {
      if (!x || typeof x !== 'object' || Array.isArray(x))
        reject(path, '需要 JSON 对象')
      const props = r.properties!
      for (const k of r.required ?? [])
        if (!Object.hasOwn(x, k)) reject(path + '.' + k, '缺少必填字段')
      for (const [k, v] of Object.entries(x)) {
        if (!Object.hasOwn(props, k)) {
          if (r.additionalProperties === false)
            reject(
              /^[a-zA-Z0-9_]{1,40}$/.test(k) ? path + '.' + k : path,
              '含有本版不支持的字段',
            )
        } else shape(v, props[k], path + '.' + k)
      }
      break
    }
    case 'array': {
      if (!Array.isArray(x)) reject(path, '需要数组')
      if (x.length < (r.minItems ?? 0) || x.length > (r.maxItems ?? Infinity))
        reject(path, '条目数应为 ' + r.minItems + ' 至 ' + r.maxItems)
      const seen = new Set<string>()
      for (let i = 0; i < x.length; i++) {
        const at = path + '[' + i + ']'
        shape(x[i], r.items!, at)
        if (r.uniqueItems) {
          // V1 uses strings and flat source records.
          const key =
            typeof x[i] === 'string'
              ? x[i]
              : JSON.stringify(x[i], Object.keys(x[i]).sort())
          if (seen.has(key)) reject(at, '条目重复')
          seen.add(key)
        }
      }
      break
    }
    case 'string': {
      if (typeof x !== 'string' || !x.trim()) reject(path, '需要非空文字')
      const length = Array.from(x).length
      if (length < (r.minLength ?? 0)) reject(path, '文字过短')
      if (length > (r.maxLength ?? Infinity))
        reject(path, '最多 ' + r.maxLength + ' 个字符')
      if (r.pattern && !new RegExp(r.pattern).test(x))
        reject(path, '格式不符合要求')
      break
    }
    case 'integer':
    case 'number':
      if (
        typeof x !== 'number' ||
        !Number.isFinite(x) ||
        (r.type === 'integer' && !Number.isInteger(x))
      )
        reject(path, '需要有效数字')
      if (x < (r.minimum ?? -Infinity) || x > (r.maximum ?? Infinity))
        reject(path, '超出允许范围')
      break
    default:
      if (!Object.hasOwn(r, 'const')) reject(path, '本版不支持此结构')
  }
}

const currencyNames: Record<string, string> = {
  美元: 'USD',
  美金: 'USD',
  $: 'USD',
  US$: 'USD',
  人民币: 'CNY',
  元: 'CNY',
  RMB: 'CNY',
  欧元: 'EUR',
  '€': 'EUR',
  港元: 'HKD',
  港币: 'HKD',
  日元: 'JPY',
  英镑: 'GBP',
  '£': 'GBP',
  加元: 'CAD',
  澳元: 'AUD',
  新台币: 'TWD',
}
const scales: Record<string, number> = {
  千: 1e3,
  万: 1e4,
  百万: 1e6,
  千万: 1e7,
  亿: 1e8,
  K: 1e3,
  M: 1e6,
  B: 1e9,
}
// Keep ARR / MRR / GMV outside the currency tokens, e.g. "ARR 100 万美元".
const isoCodes =
  Intl.supportedValuesOf?.('currency') ?? Object.values(currencyNames)
const units =
  Object.keys(currencyNames)
    .map((k) => k.replace('$', '\\$'))
    .join('|') +
  '|(?:' +
  isoCodes.join('|') +
  ')(?![A-Z])'
const quantity =
  '(\\d+(?:,\\d{3})*(?:\\.\\d+)?)\\s*(千万|百万|千|万|亿|[KMB](?![A-Z]))?'
const moneyPattern = new RegExp(
  '(' + units + ')\\s*' + quantity + '|' + quantity + '\\s*(' + units + ')',
  'gu',
)
function amounts(text: string) {
  const result: { amount: number; currency: string }[] = []
  for (const m of text.normalize('NFKC').toUpperCase().matchAll(moneyPattern)) {
    const unit = m[1] || m[6]
    const amount =
      Number((m[2] || m[4]).replaceAll(',', '')) * (scales[m[3] || m[5]] || 1)
    result.push({ amount, currency: currencyNames[unit] || unit })
  }
  return result
}
const indicators: Record<string, RegExp> = {
  arr_claim: /ARR|年化|年度经常性|年经常性/i,
  first_customer:
    /首单|首客|首笔|首个订单|(?:首|第一)[个位家]?客户|first (?:customer|client|order)/i,
  monthly_claim:
    /月度|月入|每月|月(?:均|总|营|收|流水)|单月|monthly|per month/i,
  mrr: /MRR|月(?:度)?经常性|月度重复性|每月经常性|monthly recurring/i,
  gross_revenue: /营收|毛收入|总收入|总营[业收]|累计收入|销售额|gross revenue/i,
  profit: /利润|盈利|净赚|毛利|profit/i,
  one_time: /一次性|单次|单笔|one[- ]time/i,
  gmv: /GMV|交易(?:总|金)?额|成交(?:总|金)?额/i,
}
function checkMetric(c: Case) {
  const m = c.metric
  const revenue = c.sections.revenue
  const sentences = revenue.text.split(/[。！？；;\n]/)
  if (!m) {
    if (
      revenue.kind !== 'unknown' &&
      sentences.some(
        (sentence) =>
          /ARR|MRR|GMV|月入|月度收入|首单|首位客户|净利润/i.test(sentence) &&
          !/未|不|标价|价格|定价|报价|未知|缺少|假设|没有/.test(sentence) &&
          amounts(sentence).length,
      )
    )
      reject('$.metric', '收入正文已列出商业数字，请注明指标与依据或说明缺口')
    return
  }
  if (m.attribution !== 'reported' && m.attribution !== 'author')
    reject('$.metric.attribution', '草稿不能标记独立核验或支付核验')
  if (revenue.kind === 'unknown')
    reject('$.sections.revenue.kind', '收入资料不足时请将 metric 设为 null')
  if (
    ['reported', 'author'].includes(revenue.kind) &&
    m.attribution !== revenue.kind
  )
    reject('$.metric.attribution', '应与 sections.revenue.kind 的来源类型一致')
  if (!m.refs.some((id) => revenue.refs.includes(id)))
    reject('$.metric.refs', '需要与 sections.revenue.refs 引用相同的收入来源')
  // This verifies an explicit amount, unit and basis in the revenue statement.
  // It cannot verify what the source says or whether an amount was collected.
  const entries = sentences.flatMap((sentence) =>
    amounts(sentence).map((v) => ({ ...v, sentence })),
  )
  if (!entries.length)
    reject(
      '$.sections.revenue.text',
      '请用阿拉伯数字写明金额和币种，例如 1.5 万美元',
    )
  const sameCurrency = entries.filter((v) => v.currency === m.currency)
  if (!sameCurrency.length)
    reject('$.metric.currency', '币种与 sections.revenue.text 不符')
  const equalAmount = (value: number) =>
    Math.abs(value - m.amount) <= m.amount * Number.EPSILON * 2
  const sameAmount = sameCurrency.filter((v) => equalAmount(v.amount))
  if (!sameAmount.length)
    reject(
      '$.metric.amount',
      '金额与 sections.revenue.text 不符，请按主货币单位填写',
    )
  const basis = indicators[m.kind]
  const supports = sameAmount.some(({ sentence }) => {
    const positive = sentence.replace(
      /(?:不能|并非|未见|不等于|不代表|不是|未披露|无法|没有)[^，,]*/g,
      '',
    )
    return (
      basis.test(positive) &&
      !(m.kind === 'mrr' && /广告(?:与|和|、|占)|混合收入/.test(positive))
    )
  })
  if (!supports)
    reject(
      '$.metric.kind',
      '请在 sections.revenue.text 的金额所在句写明一致的收入口径',
    )
  if (
    (m.kind === 'arr_claim' &&
      /MRR|月度收入|月度口径/i.test(m.period) &&
      !basis.test(m.period)) ||
    (['monthly_claim', 'mrr'].includes(m.kind) &&
      /ARR|年化口径/i.test(m.period) &&
      !basis.test(m.period))
  )
    reject('$.metric.period', '统计期与收入指标冲突')
  // Catch direct contradictions in the short answer. Comparisons of several
  // amounts or distinct years still need review against the public source.
  for (const sentence of c.verdict.text.split(/[。！？；;\n]/)) {
    if (
      !basis.test(sentence) ||
      /未|不|假设|对比|此前|曾经|过去|原先|历史|当初|去年|前年|旧版|早期/.test(
        sentence,
      )
    )
      continue
    const values = amounts(sentence)
    if (
      values.length === 1 &&
      (values[0].currency !== m.currency || !equalAmount(values[0].amount))
    )
      reject(
        '$.verdict.text',
        '主结论中的金额或币种与 metric 不符，比较不同期间时请注明时间',
      )
  }
}

export function validateCase(input: unknown, allowedUrls?: string[]): Case {
  shape(input, schema, '$')
  const c = input as Case
  const d = new Date(c.checkedAt + 'T00:00:00Z')
  if (
    c.checkedAt.startsWith('0000') ||
    !Number.isFinite(d.getTime()) ||
    d.toISOString().slice(0, 10) !== c.checkedAt
  )
    reject('$.checkedAt', '请填写有效日期 YYYY-MM-DD')
  const allowed =
    allowedUrls &&
    new Set(allowedUrls.filter(safeUrl).map((link) => new URL(link).href))
  const ids = new Set<string>()
  const urls = new Set<string>()
  c.sources.forEach((s, i) => {
    const at = '$.sources[' + i + ']'
    if (ids.has(s.id)) reject(at + '.id', '来源编号重复')
    ids.add(s.id)
    if (!safeUrl(s.url))
      reject(at + '.url', '请提供公开 HTTPS 来源，去除凭证和非必要参数')
    const url = new URL(s.url).href
    if (allowed && !allowed.has(url))
      reject(at + '.url', '未在检索返回的证据中登记')
    urls.add(url)
  })
  function refs(list: string[], path: string) {
    list.forEach((id, i) => {
      if (!ids.has(id)) reject(path + '[' + i + ']', '找不到本案例的来源编号')
    })
  }
  function checkClaim(claim: Claim, path: string) {
    refs(claim.refs, path + '.refs')
    if (claim.kind !== 'unknown' && !claim.refs.length)
      reject(path + '.refs', '请至少引用一个本案例的来源')
  }
  checkClaim(c.verdict, '$.verdict')
  for (const key of Object.keys(labels.sections))
    checkClaim(c.sections[key], '$.sections.' + key)
  if (
    ![c.verdict, ...Object.values(c.sections)].some(
      (claim) => claim.refs.length && claim.kind !== 'unknown',
    )
  )
    reject('$.sources', '没有可支撑判断的引用，请先保存线索')
  if (c.metric) refs(c.metric.refs, '$.metric.refs')
  checkMetric(c)
  const actions = new Set<string>()
  const products = new Set<string>()
  for (const [role, e] of Object.entries(c.experiments)) {
    const path = '$.experiments.' + role
    if (e.minutes !== 15)
      reject(path + '.minutes', '本版小样准备时间为 15 分钟')
    if (actions.has(e.action.trim()))
      reject(path + '.action', '请按实践目标设计不同的动作')
    if (products.has(e.deliverable.trim()))
      reject(path + '.deliverable', '请按实践目标设计不同的产物')
    actions.add(e.action.trim())
    products.add(e.deliverable.trim())
  }
  // Do not let model prose smuggle in a URL outside the source register.
  function checkLinks(value: unknown, path: string) {
    if (typeof value === 'string') {
      if (containsKey(value)) reject(path, '草稿含疑似 API 密钥，请移除。')
      for (const token of value.match(
        /https?:\/\/[^\s\u3000-\u9fff，。；！？“”"'<>【】]+/gi,
      ) ?? []) {
        const href = token.replace(/[.,;:!?)\]]+$/, '')
        if (!safeUrl(href) || !urls.has(new URL(href).href))
          reject(path, '正文链接未在 sources 登记，请使用来源编号')
      }
    } else if (value && typeof value === 'object') {
      for (const [k, v] of Object.entries(value))
        if (k !== 'url') checkLinks(v, path + '.' + k)
    }
  }
  checkLinks(c, '$')
  return c
}
export function validateSeeds(input: unknown): Case[] {
  if (!Array.isArray(input) || !input.length)
    reject('cases', '需要非空案例数组')
  const slugs = new Set<string>()
  return input.map((item, i) => {
    try {
      const c = validateCase(item)
      if (slugs.has(c.slug)) reject('$.slug', '项目标识不能重复')
      slugs.add(c.slug)
      return c
    } catch (error) {
      throw new Error(
        'cases[' +
          i +
          '] ' +
          (error instanceof Error ? error.message : '请检查案例数据'),
      )
    }
  })
}
