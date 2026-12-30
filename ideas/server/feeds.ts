import { get } from 'node:https'
import { safeUrl } from '../src/validate'
import { containsKey } from '../src/utils'
const endpoints = new Map([
  ['show', 'https://news.ycombinator.com/showrss'],
  ['create', 'https://www.v2ex.com/feed/create.xml'],
  [
    'ruanyf',
    'https://api.github.com/repos/ruanyf/weekly/issues?state=open&per_page=20',
  ],
])
type Article = { title: string; url: string; date: string }
const pool = new Map<
  string,
  { until: number; work: Promise<{ items: Article[] }> }
>()
function decoded(text: string) {
  return text
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]{0,512}>/g, ' ')
    .replace(
      /&(lt|gt|amp|apos|quot|#\d{1,7}|#x[a-f\d]{1,6});/gi,
      (_, key: string) => {
        const chars: Record<string, string> = {
          lt: '<',
          gt: '>',
          apos: "'",
          quot: '"',
          amp: '&',
        }
        if (key.startsWith('#')) {
          const value =
            key[1] === 'x'
              ? Number.parseInt(key.slice(2), 16)
              : Number(key.slice(1))
          return Number.isInteger(value) && value > 0 && value <= 0x10ffff
            ? String.fromCodePoint(value)
            : ''
        }
        return chars[key] || ''
      },
    )
    .replace(/[\s\u0000-\u001f]+/g, ' ')
    .trim()
    .slice(0, 200)
}
export function parseFeed(channel: string, raw: string) {
  const items: Article[] = []
  function add(title: string, url: string, date: string) {
    const allowed =
      channel === 'create'
        ? /^https:\/\/www\.v2ex\.com\/t\/\d+(?:#reply\d+)?$/
        : channel === 'show'
          ? /^https:\/\/news\.ycombinator\.com\/item\?id=\d+$/
          : /^https:\/\/github\.com\/ruanyf\/weekly\/issues\/\d+$/
    if (
      !title ||
      containsKey(title) ||
      !allowed.test(url) ||
      !safeUrl(url) ||
      isNaN(Date.parse(date)) ||
      items.some((e) => e.url === url)
    )
      return
    items.push({ title, url, date: new Date(date).toISOString() })
  }
  if (channel === 'ruanyf') {
    const rows = JSON.parse(raw)
    if (Array.isArray(rows))
      for (const row of rows)
        if (!row?.pull_request && typeof row?.title === 'string')
          add(decoded(row.title), row.html_url, row.created_at)
  } else {
    const entries = raw
      .split(channel === 'show' ? /<item[\s>]/i : /<entry[\s>]/i)
      .slice(1, 65)
    for (const entry of entries) {
      const title =
        entry.match(/<title(?:\s[^>]+)?>([\s\S]*?)<\/title>/i)?.[1] || ''
      const url =
        channel === 'show'
          ? entry.match(/<comments>([^<]+)<\/comments>/i)?.[1]
          : entry.match(/<link[^>]*href="([^"]+)"/i)?.[1]
      const date = entry.match(/<(?:pubDate|published|updated)>([^<]+)</i)?.[1]
      if (url && date) add(decoded(title), url, date)
    }
  }
  if (!items.length) throw Error('No public entries')
  return { items: items.slice(0, 20) }
}
function request(channel: string, url: string) {
  return new Promise<{ items: Article[] }>((resolve, reject) => {
    const req = get(
      url,
      {
        headers: {
          'user-agent': 'BuildLensReader/1.0',
          'accept-encoding': 'identity',
        },
        signal: AbortSignal.timeout(9500),
      },
      (res) => {
        if (res.statusCode !== 200) {
          res.resume()
          reject(Error('Unavailable'))
          return
        }
        const buf: Buffer[] = []
        let bytes = 0
        res.on('data', (b: Buffer) => {
          bytes += b.length
          if (bytes > 1500000) res.destroy(Error('Too large'))
          else buf.push(b)
        })
        res.on('error', reject)
        res.on('end', () => {
          try {
            resolve(parseFeed(channel, Buffer.concat(buf).toString('utf8')))
          } catch (e) {
            reject(e)
          }
        })
      },
    )
    req.on('error', reject)
  })
}
export async function readFeed(channel: string) {
  const url = endpoints.get(channel)
  if (!url) throw Error('Unknown channel')
  const record = pool.get(channel)
  if (record && record.until > Date.now()) return record.work
  const work = request(channel, url)
  pool.set(channel, { work, until: Date.now() + 300000 })
  try {
    return await work
  } catch (e) {
    pool.delete(channel)
    throw e
  }
}
