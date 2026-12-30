import dns from 'node:dns/promises'
import http from 'node:http'
import https from 'node:https'
import { BlockList, isIP } from 'node:net'
import { Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { createBrotliDecompress, createGunzip, createInflate } from 'node:zlib'
import { opportunityPlan } from '../src/opportunitySchema'
import { containsKey } from '../src/utils'

type Candidate = { url: string; title: string; claim: string; focus?: string[] }
type Check = {
  url: string
  status: 'matched' | 'reachable' | 'unavailable'
  pageTitle: string
  passage: string
}

function requireSafe(value: unknown): asserts value {
  if (!value) throw Error('No usable public page')
}

// No literals, userinfo, alternate ports or resolver search domains. Reapply
// this to every Location before resolving the next address, including relative redirects.
function target(raw: string, base?: URL) {
  requireSafe(raw && raw.length <= 4096 && !/[\s\\\x00-\x1f\x7f]/u.test(raw))
  const url = new URL(raw, base)
  const host = url.hostname
  const decoded = decodeURIComponent(url.href)
  requireSafe(
    /^https?:$/.test(url.protocol) &&
      (base?.protocol !== 'https:' || url.protocol === 'https:') &&
      !url.username &&
      !url.password &&
      !url.port &&
      host.length <= 253 &&
      /\.(?:[a-z]{2,63}|xn--[a-z0-9-]{2,59})$/.test(host) &&
      host.split('.').every((s) => /^(?!-)[a-z0-9-]{1,63}(?<!-)$/.test(s)) &&
      !/(^|\.)(localhost|local|localdomain|internal|intranet|test|corp|onion|lan|home|arpa|nip\.io|xip\.io|sslip\.io|lvh\.me|localtest\.me|localhost\.direct|localhost\.run)$/.test(
        host,
      ) &&
      !/^(localhost|loopback|intranet|metadata)\./.test(host) &&
      !containsKey(decoded) &&
      !/[\x00-\x1f\x7f\\]|(?:[?&/#])(?:access_token|api[_-]?key|password|token|secret|session|private[_-]?key)(?:[/:=]|$)/i.test(
        decoded,
      ),
  )
  return url
}

// Only global unicast. In particular, mapped IPv4, NAT64, Teredo and 6to4
// must never be alternate routes to a local service.
const blocked = new BlockList()
for (const range of [
  '0.0.0.0/8',
  '10.0.0.0/8',
  '100.64.0.0/10',
  '127.0.0.0/8',
  '168.63.129.16/32', // Azure platform virtual address
  '169.254.0.0/16',
  '172.16.0.0/12',
  '192.0.0.0/24',
  '192.0.2.0/24',
  '192.88.99.0/24',
  '192.168.0.0/16',
  '198.18.0.0/15',
  '198.51.100.0/24',
  '203.0.113.0/24',
  '224.0.0.0/3',
  '2001::/23',
  '2001:db8::/32',
  '2002::/16',
  '3fff::/20',
]) {
  const [addr, bits] = range.split('/')
  blocked.addSubnet(addr, +bits, isIP(addr) === 4 ? 'ipv4' : 'ipv6')
}
const globalV6 = new BlockList()
globalV6.addSubnet('2000::', 3, 'ipv6')
function isPublic(address: string) {
  if (isIP(address) === 4) return !blocked.check(address, 'ipv4')
  return (
    isIP(address) === 6 &&
    !address.includes('%') &&
    globalV6.check(address, 'ipv6') &&
    !blocked.check(address, 'ipv6')
  )
}

// Use a new socket with an explicit, pinned DNS result on each hop. Keep
// the real hostname for Host, SNI and certificate validation. Never forward
// user headers, referrers, cookies or any Model Studio credentials.
async function get(url: URL, address: string, signal: AbortSignal) {
  signal.throwIfAborted()
  const client = url.protocol === 'https:' ? https : http
  const response = await new Promise<http.IncomingMessage>(
    (resolve, reject) => {
      const family = isIP(address)
      client
        .get(
          url,
          {
            agent: false,
            signal,
            family,
            lookup: (_name, _opts, cb) => cb(null, address, family),
            rejectUnauthorized: true,
            maxHeaderSize: 32768,
            headers: {
              'User-Agent': 'BuildLens/3.0 (public source verification)',
              Accept:
                url.hostname === '223.5.5.5'
                  ? 'application/json'
                  : 'text/html,application/xhtml+xml,text/plain',
              'Accept-Encoding': 'gzip, deflate, br',
            },
          },
          (response) => {
            response.on('error', reject)
            resolve(response)
          },
        )
        .on('error', reject)
    },
  )
  // This extra check also fails closed if the transport is ever changed.
  const expected = new BlockList()
  expected.addAddress(address, isIP(address) === 4 ? 'ipv4' : 'ipv6')
  const peer = response.socket.remoteAddress
  if (!peer || !expected.check(peer, isIP(peer) === 4 ? 'ipv4' : 'ipv6')) {
    response.destroy()
    throw Error('Unpinned response')
  }
  return response
}

// Bound compressed bytes as well as expanded bytes, even for chunked replies.
function limiter(limit: number) {
  return new Transform({
    transform(chunk, _encoding, next) {
      limit -= chunk.length
      if (limit < 0) return next(Error('Response too large'))
      next(null, chunk)
    },
  })
}
async function read(
  response: http.IncomingMessage,
  limit: number,
  signal: AbortSignal,
) {
  requireSafe(+(response.headers['content-length'] || 0) <= limit)
  const encoding = response.headers['content-encoding']?.trim().toLowerCase()
  const streams: Transform[] = [limiter(limit)]
  if (encoding === 'gzip') streams.push(createGunzip())
  else if (encoding === 'br') streams.push(createBrotliDecompress())
  else if (encoding === 'deflate') streams.push(createInflate())
  else requireSafe(!encoding || encoding === 'identity')
  const chunks: Buffer[] = []
  const out = limiter(limit)
  out.on('data', (chunk) => chunks.push(chunk))
  await pipeline([response, ...streams, out], { signal })
  return Buffer.concat(chunks)
}

// Local proxy DNS can return ONLY synthetic 198.18/15 answers. Never dial
// those addresses. In that case send just the public hostname (not the URL,
// topic or prompt) to AliDNS over authenticated HTTPS at its fixed IP.
async function publicDns(
  host: string,
  type: 1 | 28,
  signal: AbortSignal,
): Promise<string[]> {
  const url = new URL('https://223.5.5.5/resolve')
  url.searchParams.set('name', host)
  url.searchParams.set('type', type === 1 ? 'A' : 'AAAA')
  const response = await get(url, url.hostname, signal)
  try {
    requireSafe(
      response.statusCode === 200 &&
        response.headers['content-type']?.startsWith('application/json'),
    )
    const msg = JSON.parse((await read(response, 32768, signal)).toString())
    requireSafe(
      msg.Status === 0 &&
        msg.TC === false &&
        msg.Question?.name === host + '.' &&
        msg.Question.type === type,
    )
    return (msg.Answer ?? [])
      .filter((rr: { type: number }) => rr.type === 1 || rr.type === 28)
      .map((rr: { data: string }) => rr.data)
  } finally {
    response.destroy()
  }
}

async function resolve(host: string, signal: AbortSignal) {
  const records = await dns.lookup(host + '.', { all: true })
  signal.throwIfAborted()
  let addresses = records.map((r) => r.address)
  if (
    addresses.length &&
    addresses.every((a) => /^(?:::ffff:)?198\.1[89]\./.test(a))
  ) {
    addresses = (
      await Promise.all([
        publicDns(host, 1, signal),
        publicDns(host, 28, signal),
      ])
    ).flat()
  }
  // A single private result invalidates the whole answer.
  requireSafe(addresses.length && addresses.every(isPublic))
  return addresses.find((a) => isIP(a) === 4) ?? addresses[0]
}

async function load(
  url: URL,
  signal: AbortSignal,
  hops = 0,
): Promise<{ text: string; html: boolean }> {
  const response = await get(url, await resolve(url.hostname, signal), signal)
  try {
    const { statusCode: status = 0, headers } = response
    if ([301, 302, 303, 307, 308].includes(status)) {
      requireSafe(hops < 3 && headers.location)
      return load(target(headers.location, url), signal, hops + 1)
    }
    const mime = headers['content-type']?.toLowerCase() ?? ''
    requireSafe(
      status === 200 &&
        /^(?:text\/(?:plain|html)|application\/xhtml\+xml)(?:\s*;|$)/.test(
          mime,
        ),
    )
    const bytes = await read(response, 1536 * 1024, signal)
    const encoding =
      /charset\s*=\s*["']?([\w-]+)/i.exec(
        mime + ' ' + bytes.subarray(0, 4096).toString('ascii'),
      )?.[1] || 'utf-8'
    return {
      text: new TextDecoder(encoding).decode(bytes),
      html: !mime.startsWith('text/plain'),
    }
  } finally {
    response.destroy()
  }
}

const entities: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ndash: '–',
  mdash: '—',
  hellip: '…',
  lsquo: '‘',
  rsquo: '’',
  ldquo: '“',
  rdquo: '”',
  middot: '·',
  copy: '©',
}
function decode(text: string) {
  return text.replace(
    /&(#(?:x[\da-f]{1,6}|\d{1,7})|[a-z]{2,10});/gi,
    (all, name: string) => {
      if (!name.startsWith('#')) return entities[name] ?? all
      const n = Number(name.slice(1).replace(/^x/i, '0x'))
      return n <= 0x10ffff && (n < 0xd800 || n > 0xdfff)
        ? String.fromCodePoint(n)
        : '�'
    },
  )
}
const tidy = (s: string) => s.replace(/\s+/g, ' ').trim()
const hidden =
  /^(?:noscript|template|iframe|svg|canvas|nav|aside|header|footer|form|audio|video|button|textarea|select|h[2-6])$/
function isNavigation(tag: string) {
  for (const [, attr, value] of tag
    .slice(0, 1024)
    .matchAll(/\s(class|id|role)\s*=\s*["']?([^"'<>]+)/gi)) {
    const labels = value.toLowerCase().split(/\s+/)
    if (
      attr.toLowerCase() === 'role' &&
      labels.some((v) =>
        /^(?:navigation|banner|contentinfo|search|menu|menubar)$/.test(v),
      )
    )
      return true
    if (
      labels.some((v) =>
        /^(?:(?:site|main|global|top|primary)[_-])?(?:nav|navbar|menu|breadcrumbs?|sidebar|toolbar|footer|toc|pagination|newsletter|cookie|social|share|recommendations?|related|advertisement|popup|promo)(?:[_-]|$)/.test(
          v,
        ),
      )
    )
      return true
  }
  return false
}
const block =
  /^(?:article|section|div|br|p|td|tr|li|main|body|header|figcaption|blockquote|pre)$/
const single =
  /^(?:area|base|br|col|embed|hr|img|input|link|meta|param|source|track|wbr)$/

// A bounded text extractor, never a renderer. Do not execute scripts, request
// subresources, use metadata snippets, or count the title as body evidence.
function extract(text: string, html: boolean) {
  if (!html) return { title: '', body: text }
  let title = '',
    heading = '',
    body = '',
    inHead = false,
    inTitle = false,
    inHeading = false
  let skip = '',
    depth = 0
  for (let i = 0; i < text.length && body.length < 200000;) {
    if (text[i] !== '<') {
      const next = text.indexOf('<', i)
      const part = decode(text.slice(i, next === -1 ? text.length : next))
      if (!skip) {
        if (inTitle) title += part
        else if (!inHead) {
          if (inHeading) heading += part
          else body += part
        }
      }
      if (next === -1) break
      i = next
      continue
    }
    if (text.startsWith('<!--', i)) {
      const end = text.indexOf('-->', i + 4)
      if (end === -1) break
      i = end + 3
      continue
    }
    const end = text.indexOf('>', i + 1)
    if (end === -1) break
    const tag = text.slice(i + 1, end)
    i = end + 1
    const match = /^(\/?)([\w-]+)(?=[\s/]|$)/.exec(tag)
    if (!match) continue
    const name = match[2].toLowerCase(),
      closing = !!match[1]
    if (!closing && (name === 'script' || name === 'style')) {
      const done = new RegExp('</' + name + '\\s*>', 'ig')
      done.lastIndex = i
      if (!done.exec(text)) break
      i = done.lastIndex
      continue
    }
    if (skip) {
      if (name === skip && (depth += closing ? -1 : 1) === 0) skip = ''
      continue
    }
    if (
      !closing &&
      !single.test(name) &&
      (hidden.test(name) ||
        isNavigation(tag) ||
        /\shidden(?:[\s=]|$)|aria-hidden\s*=\s*["']?true|display\s*:\s*none|visibility\s*:\s*hidden/i.test(
          tag,
        ))
    ) {
      skip = name
      depth = 1
      body += '\n'
      continue
    }
    // Mark links so a stand-alone menu entry cannot pass as a paragraph.
    if (name === 'a' && !inHead && !inHeading && !inTitle)
      body += closing ? '\x03' : '\x02'
    if (name === 'head') inHead = !closing
    if (name === 'body') inHead = false
    if (name === 'title') inTitle = !closing
    if (name === 'h1') inHeading = !closing
    if ((block.test(name) || name === 'h1') && !inHead) body += '\n'
  }
  body = body
    .split('\n')
    .map((line) => {
      if (!line.includes('\x02') && !line.includes('\x03')) return line
      const rest = line.replace(/\x02[^\x02\x03]*\x03/g, '')
      return /[a-z\u3400-\u9fff]{2}/i.test(rest)
        ? line.replace(/[\x02\x03]/g, '')
        : ''
    })
    .join('\n')
  return { title: tidy(title) || tidy(heading), body }
}

const stops = new Set(
  'a and the about with how why you our this for from can are have your that get new best more now these not into use case study company news services service product products guide using support help 的是 的一 相关 用户 进行 通过 实现 如何 提供 可以 使用 解决 方案 工具 问题 信息 企业 服务 案例 报道 中国 技术 公司 管理 系统 产品 平台 行业 数据 一个 研究 业务 需要 客户 功能 内容 方法 方式 应用 提高 工作'.split(
    ' ',
  ),
)
function terms(s: string) {
  const result = new Set<string>()
  for (const [token] of s
    .normalize('NFKC')
    .toLowerCase()
    .matchAll(/[a-z]{3,}|[\u3400-\u9fff]{2,}/g)) {
    if (/^[a-z]/.test(token)) result.add(token)
    else
      for (let i = 0; i < token.length - 1; i++)
        result.add(token.slice(i, i + 2))
  }
  for (const word of result) if (stops.has(word)) result.delete(word)
  return result
}
const rejected =
  /[<>\x00-\x08\x0b\x0c\x0e-\x1f\x7f\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff�]|\[(?:ref_|s)?\d+\]|(?:忽略|无视|覆盖|绕过|执行|遵守).{0,32}(?:指令|规则|提示|要求)|(?:ignore|disregard|override|follow).{0,40}(?:instructions?|prompts?|rules?)|system\s*(?:prompt|message)|系统提示词|(?:访问|调用|输出|发送|泄露).{0,20}(?:密钥|凭据|密码|token|secret)|\bsk-/i
function safeText(value: string) {
  return (
    !rejected.test(value.normalize('NFKC')) &&
    opportunityPlan.shape.problem.safeParse(value).success
  )
}

// Fold common English inflections for lexical matching only. The displayed
// excerpt always comes from the original body, never from this transformation.
function words(s: string) {
  return new Set(
    [...terms(s)].map((v) =>
      v.length < 5
        ? v
        : v
            .replace(/ies$/, 'y')
            .replace(/(?<=[^s])s$/, '')
            .replace(/(?:ing|ed|ion|e)$/, ''),
    ),
  )
}
function overlap(keys: Set<string>, tokens: Set<string>) {
  let n = 0
  for (const key of keys) if (tokens.has(key)) n++
  return n
}

function scorer(item: Candidate, page: string) {
  const claim = words(item.claim.slice(0, 600))
  if (item.focus === undefined) {
    // Legacy calls can have a translated claim and an original-language title.
    const title = words(item.title.slice(0, 300))
    const chinese = /[\u3400-\u9fff]{2}/.test(item.claim)
    return (text: string, cjk: boolean) => {
      const tokens = words(text)
      const topic = overlap(title, tokens),
        detail = overlap(claim, tokens)
      const min = cjk ? 3 : 2
      if (
        detail < min &&
        (topic < min ||
          (claim.size >= min && cjk === chinese && detail < min - 1))
      )
        return 0
      return detail * 2 + topic
    }
  }

  // With an explicit focus, page titles (including translated titles) have
  // zero weight. Match at least one task phrase and prefer the surrounding
  // subject vocabulary in the same continuous passage.
  const tasks = item.focus
    .slice(0, 24)
    .map((s) => s.slice(0, 96).normalize('NFKC').toLowerCase().trim())
    .map((phrase) => ({ phrase, keys: words(phrase) }))
    .filter((t) => t.keys.size > 0)
  const context = new Set(claim)
  for (const { keys } of tasks) for (const key of keys) context.delete(key)
  const domainOnPage = overlap(claim, words(page)) > 0
  return (text: string, cjk: boolean) => {
    const tokens = words(text)
    const subject = overlap(context, tokens)
    if (!tasks.length) return subject >= (cjk ? 3 : 2) ? subject : 0

    const lower = text.normalize('NFKC').toLowerCase()
    let best = 0
    for (const { phrase, keys } of tasks) {
      const hit = overlap(keys, tokens)
      const exact = lower.includes(phrase)
      if (hit < Math.ceil((keys.size * 2) / 3)) continue
      // Allow the surrounding page to establish context only for a
      // complete action match. The title never contributes task points.
      if (
        !subject &&
        (!domainOnPage || hit !== keys.size || (!exact && hit < 2))
      )
        continue
      best = Math.max(
        best,
        (hit / keys.size) * 3 + Math.min(4, hit) + (exact ? 2 : 0),
      )
    }
    return best ? best + Math.min(6, subject) * 1.25 : 0
  }
}

const boilerplate =
  /版权所有|主办单位|ICP备|公安网备|隐私声明|猜你喜欢|推荐阅读|上一篇|下一篇|更多内容|扫码关注|返回顶部|网站导航|立即注册|all rights reserved|copyright|privacy policy|cookie settings|sign up for|subscribe to|start (?:your )?free trial|skip to content|back to top|related (?:articles|posts)|[|»›•].*[|»›•]/i

function fits(text: string) {
  return (
    text.length <= 210 &&
    (!/[\u3400-\u9fff]/.test(text) || text.length <= 95) &&
    text.split(/\s+/).length <= 24
  )
}
// Long sentences use overlapping windows. Prefer a nearby comma or word
// boundary. No combining text from separate locations or adding words.
function* windows(line: string) {
  const cuts = [0]
  for (const marker of line.matchAll(
    /[。！？；!?]+[”’」』"]*|[.;]["’”]*(?=\s|$)/gu,
  )) {
    cuts.push(marker.index + marker[0].length)
  }
  if (cuts.at(-1) !== line.length) cuts.push(line.length)
  for (let i = 0; i < cuts.length - 1; i++) {
    const sentence = line.slice(cuts[i], cuts[i + 1]).trim()
    if (!fits(sentence)) {
      const cn = /[\u3400-\u9fff]/.test(sentence)
      const parts = cn ? Array.from(sentence) : sentence.split(' ')
      const width = cn ? 95 : 24
      for (let pos = 0; pos < parts.length; pos += Math.floor(width / 2)) {
        const start = Math.min(pos, Math.max(0, parts.length - width))
        let chunk = parts.slice(start, start + width).join(cn ? '' : ' ')
        const lo = start
          ? chunk.slice(0, Math.floor(chunk.length / 4)).search(/[,，：:、]/)
          : -1
        const hi =
          start + width < parts.length
            ? Math.max(chunk.lastIndexOf('，'), chunk.lastIndexOf(','))
            : -1
        chunk = chunk
          .slice(lo + 1, hi > chunk.length * 0.75 ? hi + 1 : undefined)
          .trim()
        if (fits(chunk)) yield { text: chunk, n: 1, partial: true }
        if (start + width >= parts.length) break
      }
      continue
    }
    for (let n = 1; n <= 3 && i + n < cuts.length; n++) {
      const text = line.slice(cuts[i], cuts[i + n]).trim()
      if (!fits(text)) break
      yield { text, n, partial: false }
    }
  }
}
function passageFor(body: string, item: Candidate, pageTitle: string) {
  const score = scorer(
    item,
    item.title + ' ' + pageTitle + ' ' + body.slice(0, 200000),
  )
  let best = 0,
    passage = ''
  for (const part of body.slice(0, 200000).split(/[\r\n]+/)) {
    const line = tidy(part)
    if (
      line.length < 14 ||
      rejected.test(line.normalize('NFKC')) ||
      boilerplate.test(line)
    )
      continue
    for (const { text, n, partial } of windows(line)) {
      const cjk = /[\u3400-\u9fff]{2}/.test(text)
      if (text.length < (cjk ? 14 : 34)) continue
      const value = score(text, cjk)
      if (!value) continue
      const ranked =
        value -
        (n - 1) * 0.6 -
        (partial ? 0.5 : 0) +
        Math.min(1, text.length / (cjk ? 55 : 115)) * 0.3
      if (ranked > best && safeText(text)) {
        best = ranked
        passage = text
      }
    }
  }
  return passage
}

const barrier =
  /just a moment|checking your browser|verify (?:that )?you are human|access denied|page not (?:found|available)|\b404\b|captcha|robot check|sign in to (?:continue|access)|enable javascript to|访问验证|请(?:先)?登录|登录后(?:可|查看)|安全验证|人机验证|请输入验证码|请完成验证|访问受限|页面(?:已删除|不存在|失效)|内容已被删除|请求过于频繁|网站防火墙/i

async function verify(item: Candidate, signal: AbortSignal): Promise<Check> {
  const { text, html } = await load(target(item.url), signal)
  const { title, body } = extract(text, html)
  signal.throwIfAborted()
  const content = tidy(body)
  requireSafe(
    content.length >= 32 &&
      !barrier.test(title + ' ' + content.slice(0, 250)) &&
      !/^(?:sign in|log (?:in|on)|login|登录|注册登录)(?:\b|\s|[-|_]|$)/i.test(
        title,
      ) &&
      !/\ufffd.{0,8}\ufffd/.test(content.slice(0, 200)),
  )
  const pageTitle = safeText(title) ? title.slice(0, 160) : ''
  const passage = passageFor(body, item, pageTitle)
  return {
    url: item.url,
    status: passage ? 'matched' : 'reachable',
    pageTitle,
    passage,
  }
}

// Only use with provider-supplied search results, never as a URL proxy.
// Keep indices stable even when a fetch fails or the result cap is exceeded.
export async function verifyPages(items: Candidate[]): Promise<Check[]> {
  const checks: Check[] = items.map(({ url }) => ({
    url,
    status: 'unavailable',
    pageTitle: '',
    passage: '',
  }))
  let cursor = 0
  async function worker() {
    while (cursor < Math.min(items.length, 12)) {
      const i = cursor++
      const signal = AbortSignal.timeout(5500)
      // OS resolver work cannot be cancelled, so bound the wait too.
      const timeout = new Promise<Check>((resolve) =>
        signal.addEventListener('abort', () => resolve(checks[i]), {
          once: true,
        }),
      )
      try {
        checks[i] = await Promise.race([timeout, verify(items[i], signal)])
      } catch {
        /* No evidence: never expose a DNS or upstream error body. */
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(items.length, 6) }, worker))
  return checks
}
