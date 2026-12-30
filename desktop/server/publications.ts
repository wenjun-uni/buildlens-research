import { createHash } from 'node:crypto'
import type { Item } from '../src/match'
import { containsKey } from '../src/utils'
import { safeUrl } from '../src/validate'

function words(text: string) {
  return (text.toLowerCase().match(/[a-z]+/g) || []).map((w) =>
    w.length < 5
      ? w
      : w
          .replace(/ies$/, 'y')
          .replace(/([^s])s$/, '$1')
          .replace(/(?<=[a-z]{3})(?:ing|ed)$/, '')
          .replace(/(?<=[a-z]{4})er$/, '')
          .replace(/([bgnpt])\1$/, '$1')
          .replace(/e$/, ''),
  )
}

function clean(v: unknown) {
  if (
    typeof v !== 'string' ||
    v.length > 18000 ||
    containsKey(v) ||
    /[@\x00-\x08\x0b\x0c\x0e-\x1f\x7f\u202a-\u202e\u2066-\u2069]|https?:|www\.|\d{8,}|ignore (all|previous)|system prompt|忽略.{0,8}指令/i.test(
      v,
    )
  )
    return ''
  const text = v
    .replace(
      /<\/?(?:jats:)?(?:title|p|italic|bold|sec|sup|sub|abstract)\b[^<>]*>/gi,
      ' ',
    )
    .replace(/\s+/g, ' ')
    .trim()
  return /[<>]/.test(text) ? '' : text
}

function record(raw: unknown, wanted: string[]): Item | undefined {
  if (!raw || typeof raw !== 'object') return
  const { DOI, title, abstract } = raw as Record<string, unknown>
  if (
    typeof DOI !== 'string' ||
    !/^10\.\d{4,9}\/[-_.;()/:a-z0-9]{1,220}$/i.test(DOI) ||
    DOI.split('/').some((p) => !p || p === '.' || p === '..')
  )
    return
  const url = 'https://doi.org/' + DOI
  if (!safeUrl(url)) return
  const name = Array.isArray(title) ? clean(title[0]) : ''
  const tokens = words(name)
  if (
    tokens.length < 5 ||
    name.length > 180 ||
    /\b(?:erratum|withdrawn|retract(?:ed|ion))\b|^correction(?:\s+to\b|:)/i.test(
      name,
    )
  )
    return
  const match = (seq: string[]) =>
    seq.some((_, i) => wanted.every((w) => seq.slice(i, i + 12).includes(w)))
  if (!match(tokens)) return
  const start = clean(abstract).replace(/^abstract\s*[:.]?\s*/i, '')
  const excerpt =
    start.length > 300 ? start.slice(0, 300).replace(/\s+\S*$/, '') : start
  const hasExcerpt = !!excerpt && match(words(excerpt))
  return {
    id:
      'doi-' +
      createHash('sha256').update(DOI.toLowerCase()).digest('hex').slice(0, 24),
    name,
    url,
    kind: 'research',
    source: 'Crossref',
    category: '研究题录',
    region: '海外',
    group: '在线补充',
    web: true,
    desc: hasExcerpt ? '摘要节选 · ' + excerpt : '题录标题 · ' + name,
    limit:
      (hasExcerpt ? '仅核对题录和摘要开头。' : '仅核对题录标题。') +
      '未读全文，仅用作相邻线索，不能据此推断效果或付费需求。',
  }
}

async function lookup(phrase: string) {
  const res = await fetch(
    'https://api.crossref.org/works?query.title=' +
      encodeURIComponent(phrase) +
      '&rows=16&select=title,DOI,abstract',
    {
      signal: AbortSignal.timeout(5000),
      redirect: 'error',
      headers: {
        accept: 'application/json',
        'user-agent': 'BuildLens/2.0 (local research)',
      },
    },
  )
  if (!res.ok || !res.body) throw Error()
  const reader = res.body.getReader(),
    chunks: Uint8Array[] = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    if ((size += value.length) > 1000000) {
      await reader.cancel()
      throw Error()
    }
    chunks.push(value)
  }
  const rows = JSON.parse(Buffer.concat(chunks).toString('utf8'))?.message
    ?.items
  if (!Array.isArray(rows)) throw Error()
  const wanted = words(phrase)
  return (rows as unknown[])
    .slice(0, 16)
    .map((row) => record(row, wanted))
    .filter((x): x is Item => !!x)
    .sort(
      (a, b) =>
        Number(b.desc.startsWith('摘要')) - Number(a.desc.startsWith('摘要')),
    )
}

// Only pass the public phrases already accepted by discover(), never the prompt.
export async function publications(
  queries: string[],
): Promise<{ entries: Item[]; ok: string[] }> {
  const allowed = [
    ...new Set(
      queries.filter(
        (q) =>
          typeof q === 'string' &&
          /^[a-z]{2,22}( [a-z]{2,22}){1,5}$/.test(q) &&
          new Set(words(q)).size >= 2,
      ),
    ),
  ].slice(0, 2)
  const results = await Promise.allSettled(allowed.map(lookup))
  const entries: Item[] = [],
    seen = new Set<string>()
  for (const result of results) {
    if (result.status !== 'fulfilled') continue
    let count = 0
    for (const item of result.value) {
      const title = item.name.toLowerCase()
      if (seen.has(item.id) || seen.has(title)) continue
      seen.add(item.id)
      seen.add(title)
      entries.push(item)
      if (++count === 4) break
    }
  }
  return {
    entries,
    ok: results.some((r) => r.status === 'fulfilled') ? ['Crossref'] : [],
  }
}
