import {
  opportunityPlan,
  type OpportunityRequest,
  type OpportunityPlan,
} from '../src/opportunitySchema'

export type Notes = Omit<OpportunityRequest, 'requestId' | 'confirmed'>
type Usage = { inputTokens: number; outputTokens: number }
export type Reply = {
  status: number
  body: (
    | {
        plan: OpportunityPlan
        warnings?: string[]
        recovery?: { status: number; code: string; error: string }
      }
    | { error: string; code?: string }
  ) & { usage?: Usage; model?: string }
}

export function fail(status: number, error: string, code?: string): Reply {
  return { status, body: { error, ...(code ? { code } : {}) } }
}

// Never echo untrusted provider messages, field names, snippets or bad IDs.
const issues = {
  QWEN_ENVELOPE: '百炼返回的消息结构异常或为空。请先核对模型和用量。',
  QWEN_FILTERED:
    '千问未提供可用文本，可能触发了内容限制。请检查输入中是否存在敏感内容。',
  QWEN_TRUNCATED:
    '千问输出未写完。请缩短问题或减少参考条数后再决定是否重新分析。',
  QWEN_FORMAT: '千问输出未能读成完整方案，已保留本机草稿。请先核对用量。',
  QWEN_FIELDS: '千问结果缺少必填项、包含多余字段或超过长度限制。请先核对用量。',
  QWEN_STEPS: '千问没有返回 3 至 7 项完整行动。可先使用本机行动清单。',
  QWEN_UNSAFE:
    '千问返回的内容含链接、敏感信息、异常指令或收益保证，已拦截。请核对所选摘要。',
  QWEN_CITATION:
    '千问引用不在本次材料中、缺失或重复。请先核对已选来源，本次回答未被采纳。',
}
export function invalid(reason: keyof typeof issues): Reply {
  return fail(502, issues[reason] + ' 本次可能计费，未自动重试。', reason)
}

export function shortSignals(notes: Notes): Notes {
  return {
    ...notes,
    signals: notes.signals.map((item, i) => ({ ...item, id: 'S' + (i + 1) })),
  }
}

function object(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === 'object' && !Array.isArray(v)
}

// Tolerate one JSON code fence, an optional plan wrapper and trailing commas.
// Only fix commas outside string literals. Never accept prose around a JSON fragment.
function decode(content: string, warnings: Set<string>): unknown {
  let text = content.trim()
  if (text.startsWith('```') && text.endsWith('```')) {
    text = text
      .slice(3, -3)
      .replace(/^json\s*/i, '')
      .trim()
    warnings.add('已移除回答外层的代码标记。')
  }
  try {
    return JSON.parse(text)
  } catch {
    const repaired = text.replace(/"(?:[^"\\]|\\.)*"|,(?=\s*[}\]])/g, (m) =>
      m === ',' ? '' : m,
    )
    if (repaired === text) return null
    try {
      const raw: unknown = JSON.parse(repaired)
      warnings.add('已修正 JSON 结尾多余的逗号。')
      return raw
    } catch {
      return null
    }
  }
}

function resolveIds(
  value: unknown,
  notes: Notes,
  aliases: boolean,
  warnings: Set<string>,
) {
  const original = notes.signals.map((s) => s.id)
  const source = typeof value === 'string' ? value.split(/[,，、]/) : value
  if (
    !Array.isArray(source) ||
    !source.length ||
    source.length > original.length
  )
    return
  const mapped = new Set<string>()
  for (const id of source) {
    if (typeof id !== 'string' && !Number.isSafeInteger(id)) return
    const item = aliases
      ? String(id).normalize('NFKC').trim()
      : String(id).trim()
    let resolved: string | undefined
    if (!aliases) {
      // Legacy gateways return real IDs. Never guess the intended URL from a name.
      if (original.includes(item)) resolved = item
    } else {
      // Alias resolution is tied to the exact order sent on this request only.
      const m = /^(?:S?(10|[1-9])|\[S?(10|[1-9])\]|【S?(10|[1-9])】)$/i.exec(
        item,
      )
      if (m) {
        const index = Number(m[1] || m[2] || m[3])
        resolved = original[index - 1]
        if (item !== 'S' + index)
          warnings.add('已将可唯一识别的数字来源编号还原为对应资料。')
      }
    }
    if (!resolved || mapped.has(resolved)) return
    mapped.add(resolved)
  }
  return Array.from(mapped)
}

const fieldNames = [
  'customer',
  'problem',
  'adaptation',
  'offer',
  'channel',
  'pitch',
  'validation',
  'risks',
  'verdict',
  'economics',
] as const
const numeric =
  /(?:[¥￥$]\s*)?\d+(?:\.\d+)?\s*(?:%|元|块钱|小时|分钟|秒|个月|周|天|单|次|岁|人|件|笔|份|万|亿)/g
function quantities(text: string) {
  return text.normalize('NFKC').replace(/\s/g, '').match(numeric) || []
}

// Localize explicit false attribution only. Failure to see a red flag is NOT
// independent verification. Trial targets and labelled cost inputs stay intact.
function stripFalseAttribution(
  text: string,
  given: Set<string>,
  warnings: Set<string>,
) {
  return text.replace(/[^。！？\n]+/gu, (sentence) => {
    if (
      !/(?:用户|本人|客户|你|您|店主|对方)(?:已经|已|本人|的|曾)?(?:明确表示|表示|反映|已提供|透露|自述|自报|提到|说过|报告称)|(?:原话|自述|据你|据您|据用户描述|你说|你提到)/u.test(
        sentence,
      )
    )
      return sentence
    const [claim] = sentence.split(
      /[，,；;]\s*(?:拟定|建议|假设|计划|演示|试验|目标|可先)/,
    )
    if (!quantities(claim).some((n) => !given.has(n))) return sentence
    warnings.add(
      '有数字被归为用户自述，但输入中未找到相同数量及单位，已撤下相关句子。',
    )
    return '该量化说法缺少用户原话支持，请先实测'
  })
}

export function reviewOpportunity(
  notes: Notes,
  raw: unknown,
  aliases = false,
  secret?: string,
  local = false,
): Reply {
  const warnings = new Set<string>()
  if (typeof raw === 'string') {
    if (raw.length > 18000) return invalid('QWEN_FIELDS')
    if (secret && raw.includes(secret)) return invalid('QWEN_UNSAFE')
    raw = decode(raw, warnings)
  }
  if (!object(raw)) return invalid('QWEN_FORMAT')
  if (Object.keys(raw).length === 1 && Object.hasOwn(raw, 'plan')) {
    raw = raw.plan
    if (!object(raw)) return invalid('QWEN_FORMAT')
  }
  if (secret && JSON.stringify(raw).includes(secret))
    return invalid('QWEN_UNSAFE')
  const parsed = { ...raw }
  const ids = resolveIds(parsed.usedIds, notes, aliases, warnings)
  if (!ids) return invalid('QWEN_CITATION')
  parsed.usedIds = ids
  if (typeof parsed.steps === 'string' && /\n/.test(parsed.steps)) {
    parsed.steps = parsed.steps
      .trim()
      .split(/\n+/)
      .map((v) => v.trim())
    warnings.add('已按换行整理模型返回的行动步骤。')
  }
  // Validate BEFORE making any editorial changes. Unknown fields, bad URLs,
  // guarantees and credentials cannot be hidden by reference normalization.
  const candidate = opportunityPlan.safeParse(parsed)
  if (!candidate.success) {
    const issues = candidate.error.issues
    if (issues.some((x) => x.code === 'too_big' && x.path[0] !== 'steps'))
      return invalid('QWEN_FIELDS')
    if (issues.some((x) => x.code === 'too_big' && x.path[0] === 'steps'))
      return invalid('QWEN_STEPS')
    if (issues.some((x) => x.code === 'custom' && x.path[0] !== 'usedIds'))
      return invalid('QWEN_UNSAFE')
    if (issues.some((x) => x.path[0] === 'steps')) return invalid('QWEN_STEPS')
    return invalid('QWEN_FIELDS')
  }
  const plan = candidate.data,
    given = new Set(
      quantities([notes.pain, notes.who, notes.resources].join('。')),
    )
  let mismatch = false
  const citation = (n: string, explicitSource = false) => {
    const item = /^(?:[1-9]|10)$/.test(n)
      ? notes.signals[Number(n) - 1]
      : undefined
    if (!item) mismatch = true
    else if (!ids.includes(item.id)) {
      // A local model can omit negative comparisons from its index. Only
      // reconcile an explicit S label in the comparison itself, never a
      // number guessed from surrounding prose or an absent source.
      if (local && explicitSource) {
        ids.push(item.id)
        warnings.add(
          '本机模型的清单漏列了比较段中的编号，已按正文明确标出的来源补全。',
        )
      } else mismatch = true
    }
    return '[' + n + ']'
  }
  const review = (text: string, comparison = false) => {
    if (aliases) {
      // Normalize both grouped and bare labels, preserving the order in the
      // submitted material even when the model compares them in another order.
      text = text
        .replace(
          /[\[【［]([^\[\]【】［］]+)[\]】］]/g,
          (label, group: string) => {
            const mark = group
              .normalize('NFKC')
              .trim()
              .replace(/^(?:信源|来源|参考|资料)\s*:?\s*/, '')
              .replace(/s\s*(?=\d)/gi, 'S')
            if (/^S?\d+(?:\s*[,、/]\s*S?\d+)*$/.test(mark))
              return mark
                .split(/\s*[,、/]\s*/)
                .map((n) =>
                  citation(n.replace(/^S/, ''), comparison && /^S/.test(n)),
                )
                .join('')
            if (/^(?:[A-Z]\d+$|S\d+)/i.test(mark)) mismatch = true
            return label
          },
        )
        .replace(/(?<![a-z0-9_])S(\d+)(?![\w-])/gi, (_, n) =>
          citation(n, comparison),
        )
    }
    for (const ref of text.matchAll(
      /[\[【](?:来源|参考|资料)?\s*(\d+)\s*[\]】]/g,
    )) {
      if (!ids.includes(notes.signals[Number(ref[1]) - 1]?.id)) mismatch = true
    }
    return stripFalseAttribution(text, given, warnings)
  }
  plan.adaptation = review(plan.adaptation, true)
  for (const field of fieldNames)
    if (field !== 'adaptation' && plan[field])
      plan[field] = review(plan[field]!)
  plan.steps = plan.steps.map((step) => review(step))
  plan.usedIds = ids
  if (mismatch) return invalid('QWEN_CITATION')
  if (!opportunityPlan.safeParse(plan).success) return invalid('QWEN_FIELDS')
  return {
    status: 200,
    body: {
      plan,
      ...(warnings.size ? { warnings: Array.from(warnings) } : {}),
    },
  }
}
