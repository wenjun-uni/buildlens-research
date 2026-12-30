import type { Finding, Ref } from './match'

// Match complete words instead of counting overlapping character pairs as
// separate signals. Browsers without Chinese segmentation still match phrases.
const segmenter =
  typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter('zh', { granularity: 'word' })
    : undefined
const generic = new Set(
  '系统 工具 服务 方法 用户 客户 数据 管理 功能 相关 使用 需要 流程 操作 处理 信息 产品 场景 解决 方案 工作 自动 手动 人工 提供 支持 记录 可以 帮助 进行 问题 通过 包括 以及 不同 一个 实现 提高 效率 平台 软件 应用 模式 设计 实际 任务 其他 状态 通用 操作指南 解决方案 管理系统 自动化 the and with from for into that your this are can how you app online tool using user system service customer software management data process automatic solution support'.split(
    ' ',
  ),
)
const normalize = (s: string) => s.normalize('NFKC').toLowerCase().trim()

function words(text: string) {
  const list = segmenter
    ? Array.from(segmenter.segment(text), (v) => v.segment)
    : text.split(/[^a-z\u3400-\u9fff]+/)
  // ICU sometimes splits an unfamiliar two-character noun into two singletons.
  // Join only those independent units, never create subwords from longer terms.
  const single = (s: string) =>
    /^[\u3400-\u9fff]$/.test(s) && !'的是和按在从对了中为于与或把将'.includes(s)
  for (let i = 1; i < list.length; i++)
    if (single(list[i - 1]) && single(list[i])) {
      list[i - 1] += list[i]
      list[i] = ''
    }
  return new Set(
    list
      .map((w) => w.replace(/^([a-z]{4,}[^s])s$/, '$1'))
      .filter(
        (w) => /^(?:[a-z]{3,}|[\u3400-\u9fff]{2,})$/.test(w) && !generic.has(w),
      ),
  )
}

function hasAction(quote: string, research?: Finding) {
  const text = normalize(quote)
  const body = words(text)
  if (
    !body.size ||
    (body.size < 2 && (text.match(/[\u3400-\u9fff]/g) || []).length < 6)
  )
    return false
  if (!research) return true
  const hints = research.terms?.filter(Boolean) ?? []
  if (!hints.length && research.task) hints.push(research.task)
  if (!hints.length) return true
  // Two disconnected nouns from different alternative searches do not
  // establish an action. Allow terms supplied as individual words too.
  const singles = new Set<string>()
  for (const phrase of hints.flatMap((s) =>
    normalize(s).split(/(?<=[\u3400-\u9fff])\s+(?=[\u3400-\u9fff])/),
  )) {
    // A compact Chinese task can contain words split into single characters by ICU.
    for (const [unit] of phrase.matchAll(/[\u3400-\u9fff]{4,}/g)) {
      const specific = unit.replace(/[\u3400-\u9fff]{2}/g, (v) =>
        generic.has(v) ? '' : v,
      )
      if (specific.length >= 3 && text.includes(unit)) return true
    }
    const matched = [...words(phrase)].filter((w) => body.has(w))
    if (matched.length >= 2) return true
    if (matched.length === 1 && matched[0] === phrase) singles.add(phrase)
  }
  return singles.size >= 2
}

// Attach each limitation only to the numbered source(s) immediately preceding
// it. Repeated citations accumulate, so a later caveat cannot be overlooked.
function comments(text: string) {
  const sections = new Map<number, string>()
  const pattern = /((?:[\[【](?:s|来源|资料)?\d+[\]】]\s*)+)([^\[【]*)/gi
  for (const [, labels, note] of normalize(text).matchAll(pattern)) {
    for (const [label] of labels.matchAll(/\d+/g)) {
      const id = Number(label)
      sections.set(id, (sections.get(id) || '') + '\n' + note.trim())
    }
  }
  return sections
}

function missingFeature(note: string, research?: Finding) {
  if (
    /(?:^|\n)[:，、,\s]*(?:背景|相邻|仅供参考|间接|只可借鉴|不同任务)/.test(
      note,
    )
  )
    return true
  for (const [, gap] of note.matchAll(
    /(?:不能|无法|不足以|未能|没有|尚未|未|不)(?:直接)?(?:证明|说明|支持|体现|包含|涉及|覆盖|提及|描述|确认|验证|提供|展示|提到)([^，,。；;\n]{1,100})/g,
  )) {
    // A disclaimer about outcomes or willingness to pay is appropriate even
    // when the source unambiguously describes the requested operation.
    const first = gap.split(/[，,、或]/)[0]
    if (
      /付款|付费|需求|市场|盈利|效果|成效|收益|成本|意愿|转化率|节省|准确率|效率|成功率|提升|降低|缩短|减少/.test(
        first,
      )
    )
      continue
    if (
      /功能|能力|操作|步骤|环节|机制|自动|主动|实现|执行|支持|具备|能否|可以|可直接|核心|关键/.test(
        first,
      ) ||
      (research && hasAction(first, research))
    )
      return true
  }
  return false
}

/** A local downgrade only. Keep every index, source URL and excerpt intact. */
export function gateRefs(
  refs: Ref[],
  research?: Finding,
  adaptation = '',
): Ref[] {
  const notes = comments(adaptation)
  if (!notes.size && refs.length === 1) notes.set(1, normalize(adaptation))
  return refs.map((ref, i) => {
    if (ref.grade !== 'direct') return ref
    const note = notes.get(i + 1) || ''
    const excluded =
      ref.category === '已排除' ||
      /(?:^|\n)[:，、,\s]*(?:排除|无关|不适用)/.test(note)
    const online =
      research?.mode?.startsWith('千问联网') ||
      ref.group?.startsWith('千问联网')
    const why = excluded
      ? '这项资料与任务不符，保留编号供核对。'
      : missingFeature(note, research)
        ? '分析指出这项资料未覆盖关键操作，仅作步骤对照。'
        : !ref.quote?.trim() || (online && ref.status !== 'matched')
          ? '未找到可核对的操作片段，请先查看原文。'
          : !hasAction(ref.quote, research)
            ? '片段没有充分对应具体操作，请核对原文中的对象和处理步骤。'
            : ''
    return why
      ? {
          ...ref,
          grade: 'adjacent',
          why,
          category: excluded ? '已排除' : ref.category,
        }
      : ref
  })
}
