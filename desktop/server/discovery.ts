import type { Item } from '../src/match'
import { containsKey } from '../src/utils'
import { safeUrl } from '../src/validate'

// The caller constructs words from public material, never from user input.
// Apply this check before looking in the cache, even for a repeated search.
const restricted = new Set(
  (
    'i my me we our your his her they she he mr mrs ms miss sir dr professor ' +
    'email mail gmail hotmail outlook phone mobile address password account secret token private login contact ' +
    'name surname firstnames username credentials password postcode ssn bearer cookie passport ' +
    'susan susie nancy ben carlos thomas sam samuel andrew anthony taylor anderson robert johnson cheng wei patricia miller wilson ' +
    'alice bob john jane jack mary james mike peter alex charles linda smith doe jones brown williams david tom michael william daniel steve joe anna chris sarah emma paul jennifer ' +
    'zhang wang chen li liu zhao yang huang zhou wu xu sun hu ma guo he lin luo gao zeng xiao xiaoming ming'
  ).split(' '),
)

export function validPhrase(value: string, words: Set<string>) {
  if (
    typeof value !== 'string' ||
    value.length > 70 ||
    !/^[a-z]{2,22}( [a-z]{2,22}){1,4}$/.test(value)
  )
    return false
  const parts = value.split(' ')
  return (
    new Set(parts).size === parts.length &&
    parts.every((t) => words.has(t) && !restricted.has(t))
  )
}

// Keep the exact wording. Only whitespace and the boundaries of the excerpt change.
function clean(text: unknown, max: number) {
  if (
    typeof text !== 'string' ||
    text.length > max ||
    containsKey(text) ||
    /[<>\x00-\x08\x0b\x0c\x0e-\x1f\x7f\u202a-\u202e\u2066-\u2069]/u.test(text)
  )
    return ''
  return text.replace(/\s+/gu, ' ').trim()
}
function terms(s: string) {
  return [
    ...new Set(
      (s.toLowerCase().match(/[a-z]+/g) || []).map((w) =>
        w.length < 5
          ? w
          : w
              .replace(/ies$/, 'y')
              .replace(/(ches|shes|xes)$/, (v) => v.slice(0, -2))
              .replace(/([^s])s$/, '$1'),
      ),
    ),
  ]
}
function excerpt(name: string, description: string, phrase: string) {
  const wanted = terms(phrase)
  if (wanted.length < 2) return ''
  const title = terms(name)
  const starts = new Set([0])
  for (const m of description.matchAll(/[.!?]\s+|[a-z]+/gi)) {
    if (starts.size >= 120) break
    if (m.index === undefined) continue
    if (/^[.!?]/.test(m[0])) starts.add(m.index + m[0].length)
    else if (wanted.includes(terms(m[0])[0])) {
      const left = Math.max(0, Math.min(m.index - 95, description.length - 290))
      starts.add(left ? description.lastIndexOf(' ', left) + 1 : 0)
    }
  }
  let best = '',
    score = -1
  for (const start of starts) {
    let part = description.slice(start, start + 290)
    if (part.length < 200 && description.length >= 200) continue
    if (description.length > start + 290) {
      const end = Math.max(
        part.lastIndexOf('. '),
        part.lastIndexOf('! '),
        part.lastIndexOf('? '),
      )
      const cut = end >= 199 ? end + 1 : part.lastIndexOf(' ')
      if (cut < 200) continue
      part = part.slice(0, cut)
    }
    if (
      part.length < Math.min(200, description.length) ||
      /@|https?:|www\.|\d{7,}/i.test(part)
    )
      continue
    const text = terms(part)
    const body = wanted.filter((w) => text.includes(w)).length
    const matches = wanted.filter(
      (w) => title.includes(w) || text.includes(w),
    ).length
    if (!body || matches < Math.max(2, Math.ceil(wanted.length * 0.75)))
      continue
    const value =
      matches * 5 + body + (part.toLowerCase().includes(phrase) ? 2 : 0)
    if (value > score) {
      best = part
      score = value
    }
  }
  return best
}

function toItem(raw: unknown, phrase: string): Item | undefined {
  if (!raw || typeof raw !== 'object') return
  const v = raw as Record<string, unknown>
  if (
    v.kind !== 'software' ||
    typeof v.trackId !== 'number' ||
    !Number.isSafeInteger(v.trackId) ||
    v.trackId <= 0
  )
    return
  const name = clean(v.trackName, 150),
    developer = clean(v.artistName, 130) || clean(v.sellerName, 130)
  const description = clean(v.description, 12000)
  if (
    !name ||
    !developer ||
    /@|https?:|www\./i.test(name + ' ' + developer) ||
    description.length < 60
  )
    return
  const url =
    typeof v.trackViewUrl === 'string' ? v.trackViewUrl.split(/[?#]/, 1)[0] : ''
  if (
    !/^https:\/\/apps\.apple\.com\/us\/app\/(?:[^/]+\/)?id\d+$/.test(url) ||
    !url.endsWith('/id' + v.trackId) ||
    !safeUrl(url) ||
    new URL(url).pathname !== url.slice('https://apps.apple.com'.length)
  )
    return
  const desc = excerpt(name, description, phrase)
  if (!desc) return
  return {
    id: 'app-' + v.trackId,
    name,
    url,
    desc,
    kind: 'case',
    source: 'App Store',
    category: '应用商店',
    region: '海外',
    group: '在线补充',
    web: true,
    limit:
      '开发者「' +
      developer +
      '」提供的美区商店简介节选。功能、国内可用性及付费需求待核实。',
  }
}

const cache = new Map<string, { until: number; task: Promise<Item[]> }>()
async function request(phrase: string) {
  const url = new URL('https://itunes.apple.com/search')
  url.search = new URLSearchParams({
    term: phrase,
    country: 'us',
    entity: 'software',
    limit: '12',
  }).toString()
  const response = await fetch(url.toString(), {
    signal: AbortSignal.timeout(4000),
    redirect: 'error',
    headers: {
      accept: 'application/json',
      'user-agent': 'BuildLens/2.0 (local research)',
    },
  })
  if (!response.ok || !response.body) throw Error('App Store unavailable')
  const reader = response.body.getReader(),
    decoder = new TextDecoder()
  let size = 0,
    content = ''
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.length
    if (size > 1500000) {
      await reader.cancel()
      throw Error('Unexpected result size')
    }
    content += decoder.decode(value, { stream: true })
  }
  const data = JSON.parse(content + decoder.decode())
  if (!Array.isArray(data?.results)) throw Error('Unexpected result format')
  return (data.results as unknown[])
    .slice(0, 12)
    .map((v) => toItem(v, phrase))
    .filter((v): v is Item => !!v)
}

function lookup(phrase: string) {
  const hit = cache.get(phrase)
  if (hit && hit.until > Date.now()) return hit.task
  if (cache.size >= 32) cache.delete(cache.keys().next().value!)
  const task = request(phrase)
  cache.set(phrase, { until: Date.now() + 600000, task })
  task.catch(() => {
    if (cache.get(phrase)?.task === task) cache.delete(phrase)
  })
  return task
}

export async function discover(
  phrases: string[],
  words: Set<string>,
): Promise<{ entries: Item[]; queries: string[]; ok: string[] }> {
  const queries = [
    ...new Set(phrases.filter((p) => validPhrase(p, words))),
  ].slice(0, 2)
  const results = await Promise.allSettled(queries.map(lookup))
  const entries: Item[] = []
  const seen = new Set<string>()
  let successful = false
  for (const result of results) {
    if (result.status !== 'fulfilled') continue
    successful = true
    let taken = 0
    for (const item of result.value) {
      const title = item.name.toLowerCase()
      if (seen.has(item.id) || seen.has(title) || seen.has(item.desc)) continue
      seen.add(item.id)
      seen.add(title)
      seen.add(item.desc)
      entries.push({ ...item })
      if (++taken === 5) break
    }
  }
  return { entries, queries, ok: successful ? ['App Store'] : [] }
}
