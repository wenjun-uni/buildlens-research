import type { Item } from '../src/match'
import { containsKey } from '../src/utils'
import { safeUrl } from '../src/validate'
import { validPhrase } from './discovery'

// The caller has checked each phrase against the public corpus vocabulary.
// Repeat the shape and restricted-word checks at this network boundary.
const generic = new Set(
  (
    'a an and or of the to from as at by for on with in out into this that it you we using use ' +
    'app apps application software tool project solution system platform service product manager management web online ' +
    'free open source github code api ai powered smart simple easy best new based automated automatic automation assistant ' +
    'help build create make get all your data business digital mobile desktop repository example demo'
  ).split(' '),
)
function terms(text: string) {
  return new Set(
    (text.toLowerCase().match(/[a-z]+/g) ?? [])
      .map((t) =>
        t.length > 4 ? t.replace(/ies$/, 'y').replace(/([^s])s$/, '$1') : t,
      )
      .filter((t) => !generic.has(t)),
  )
}
function allowed(q: string) {
  return (
    typeof q === 'string' &&
    q.length <= 70 &&
    validPhrase(q, new Set(q.split(' '))) &&
    terms(q).size >= 2
  )
}
function project(raw: unknown, wanted: Set<string>): Item | undefined {
  if (!raw || typeof raw !== 'object') return
  const repo = raw as Record<string, unknown>
  if (
    repo.private !== false ||
    (repo.visibility !== undefined && repo.visibility !== 'public') ||
    repo.archived ||
    repo.disabled ||
    repo.fork ||
    typeof repo.id !== 'number' ||
    !Number.isSafeInteger(repo.id) ||
    repo.id <= 0
  )
    return
  const { full_name: name, html_url: url, description } = repo
  if (
    typeof name !== 'string' ||
    !/^[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?\/[a-z\d_.-]{1,100}$/i.test(name) ||
    typeof url !== 'string' ||
    url !== 'https://github.com/' + name ||
    !safeUrl(url) ||
    new URL(url).pathname !== '/' + name ||
    typeof description !== 'string' ||
    description.length > 1000 ||
    !description.trim() ||
    /[<>\x00-\x08\x0b\x0c\x0e-\x1f\x7f\u202a-\u202e\u2066-\u2069]|https?:|www\.|\S+@\S+|ignore (previous|all)|system prompt|忽略.{0,4}指令/i.test(
      description,
    ) ||
    containsKey(description)
  )
    return
  const desc = description.replace(/\s+/g, ' ').trim()
  // Never count the organization, topics, stars, or the query as evidence.
  const title = name.split('/')[1].replace(/([a-z])([A-Z])/g, '$1 $2')
  const found = terms(title + ' ' + desc)
  if ([...wanted].filter((t) => found.has(t)).length < 2) return
  return {
    id: 'github-' + repo.id,
    name,
    url,
    desc,
    source: 'GitHub',
    group: '公开项目候选',
    category: 'GitHub',
    kind: 'tool',
    web: true,
    region: '海外',
    limit:
      '仅核对仓库名和作者简介。请先查阅原项目的功能与许可，客户需求和付费意愿仍待验证。',
  }
}

const limited = 'GitHub 暂时限流，请稍后再试'
const unavailable = 'GitHub 暂时不可用，请稍后再试'
const cache = new Map<string, { until: number; task: Promise<Item[]> }>()
let blockedUntil = 0
async function search(query: string): Promise<Item[]> {
  const url = new URL('https://api.github.com/search/repositories')
  url.searchParams.set(
    'q',
    query + ' in:name,description is:public archived:false fork:false',
  )
  url.searchParams.set('per_page', '5')
  const res = await fetch(url.toString(), {
    headers: {
      accept: 'application/vnd.github+json',
      'user-agent': 'BuildLens-public-projects',
    },
    signal: AbortSignal.timeout(5000),
    redirect: 'error',
    credentials: 'omit',
  })
  if (res.status === 429 || res.status === 403) {
    const seconds = Number(res.headers.get('retry-after')) || 0
    const reset =
      Number(res.headers.get('x-ratelimit-reset')) * 1000 - Date.now()
    const rate =
      res.status === 429 ||
      res.headers.get('x-ratelimit-remaining') === '0' ||
      seconds > 0 ||
      /rate limit|abuse detection/i.test((await res.text()).slice(0, 2048))
    if (rate) {
      const delay = Math.min(
        900000,
        Math.max(1000, seconds * 1000 || Math.max(0, reset) || 60000),
      )
      blockedUntil = Math.max(blockedUntil, Date.now() + delay)
      throw Error(limited)
    }
  }
  if (!res.ok || Number(res.headers.get('content-length')) > 500000)
    throw Error(unavailable)
  const body = await res.text()
  if (body.length > 500000) throw Error(unavailable)
  const items: unknown = JSON.parse(body)?.items
  if (!Array.isArray(items)) throw Error(unavailable)
  const wanted = terms(query)
  return items
    .slice(0, 5)
    .map((r) => project(r, wanted))
    .filter((v): v is Item => !!v)
}
function lookup(query: string) {
  const now = Date.now()
  const hit = cache.get(query)
  if (hit && hit.until > now) return hit.task
  if (blockedUntil > now) return Promise.reject(Error(limited))
  if (cache.size >= 32) cache.delete(cache.keys().next().value!)
  const task = search(query)
  cache.set(query, { task, until: now + 900000 })
  task.catch(() => {
    if (cache.get(query)?.task === task) cache.delete(query)
  })
  return task
}
export async function projects(
  queries: string[],
): Promise<{ entries: Item[]; ok: string[] }> {
  const phrases = [...new Set(queries.filter(allowed))].slice(0, 2)
  const responses = await Promise.allSettled(phrases.map(lookup))
  const seen = new Set<string>(),
    status = new Set<string>()
  const entries: Item[] = []
  for (const response of responses) {
    if (response.status === 'rejected') {
      status.add(response.reason?.message === limited ? limited : unavailable)
      continue
    }
    status.add('GitHub')
    for (const item of response.value) {
      const url = item.url.toLowerCase()
      if (seen.has(item.id) || seen.has(url)) continue
      seen.add(item.id)
      seen.add(url)
      entries.push({ ...item })
    }
  }
  return { entries, ok: [...status] }
}
