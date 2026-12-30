import { AsyncLocalStorage } from 'node:async_hooks'
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { join } from 'node:path'
import { createApi } from './api'
import { CloudData, CloudInputError, validKey } from './cloudData'
import { ALI_ASR_MODEL, ALI_ASR_MAX_SECONDS } from './asr'
import { QWEN_MODEL } from './qwen'
import { createOpportunity } from './opportunity'
import { readFeed } from './feeds'

type Options = {
  origin: string
  root: string
  ownerHash: Buffer
  data: CloudData
  icp?: string
  request?: typeof fetch
  clock?: () => number
  feed?: typeof readFeed
  // Local preview only. No credential stored, including between requests.
  onceRequest?: typeof fetch
}
export const hash = (v: string) => createHash('sha256').update(v).digest()
class BadInput extends Error {
  constructor(readonly code: number) {
    super()
  }
}
async function json(req: IncomingMessage, limit: number) {
  if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'] || ''))
    throw new BadInput(415)
  if (Number(req.headers['content-length']) > limit) throw new BadInput(413)
  const chunks: Buffer[] = []
  let len = 0
  for await (const part of req.iterator({ destroyOnReturn: false })) {
    len += part.length
    if (len > limit) throw new BadInput(413)
    chunks.push(part)
  }
  try {
    const raw = JSON.parse(Buffer.concat(chunks).toString('utf8'))
    if (raw && typeof raw === 'object' && !Array.isArray(raw))
      return raw as Record<string, unknown>
  } catch {}
  throw new BadInput(400)
}

export function createCloud({
  origin,
  root,
  ownerHash,
  data,
  icp = '',
  request,
  clock = Date.now,
  feed = readFeed,
  onceRequest,
}: Options) {
  const { host, protocol, hostname } = new URL(origin)
  const secure = protocol === 'https:'
  if (
    (!secure && !(hostname === '127.0.0.1' && protocol === 'http:')) ||
    (onceRequest && (secure || hostname !== '127.0.0.1')) ||
    new URL(origin).origin !== origin ||
    ownerHash.length !== 32 ||
    (icp && !/^[\u4e00-\u9fffA-Za-z0-9-]{5,48}$/.test(icp))
  )
    throw Error('无效的站点设置')
  const ownerCookie = secure
    ? '__Host-bl_owner'
    : host === '127.0.0.1:4320'
      ? 'bl_foundry_preview'
      : 'bl_owner'
  const cookieOptions =
    '; Path=/; HttpOnly; SameSite=Strict' + (secure ? '; Secure' : '')
  const sessionLife = 7 * 24 * 3600
  const sessions = new Map<string, number>()
  const context = new AsyncLocalStorage<string>()
  const valid = (id: string) => (sessions.get(id) || 0) > clock()
  let failures: number[] = []
  let generation = 0
  function makeProvider() {
    const epoch = ++generation
    const apiKey = data.getKey()
    return createApi({
      origin,
      providerName: 'qwen',
      live: !!apiKey,
      request,
      config: {
        apiKey,
        researchModel: QWEN_MODEL,
        transcribeModel: ALI_ASR_MODEL,
      },
      issue: apiKey ? '' : '请先连接阿里云百炼',
      maxSeconds: ALI_ASR_MAX_SECONDS,
      timeout: 120_000,
      canCall: () =>
        epoch === generation &&
        valid(context.getStore() || '') &&
        data.getKey() === apiKey,
    })
  }
  let api = makeProvider()
  const opportunity = createOpportunity({
    request: onceRequest ?? request,
    clock,
  })
  function revokeSession(id: string) {
    sessions.delete(id)
    opportunity.revoke(id)
  }
  const types: Record<string, string> = {
    css: 'text/css',
    html: 'text/html',
    js: 'text/javascript',
    json: 'application/json',
    svg: 'image/svg+xml',
    webp: 'image/webp',
  }
  async function handler(req: IncomingMessage, res: ServerResponse) {
    const path = (req.url || '').split('?')[0]
    const method = req.method || ''
    const send = (code: number, body: unknown = {}) => {
      res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' })
      res.end(JSON.stringify(body))
    }
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader(
      'Permissions-Policy',
      'camera=(), microphone=(self), geolocation=()',
    )
    res.setHeader('X-Robots-Tag', 'noindex, nofollow')
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self' blob:; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'self'",
    )
    if (secure) res.setHeader('Strict-Transport-Security', 'max-age=31536000')
    if (
      req.headers.host !== host ||
      (req.headers.origin !== undefined && req.headers.origin !== origin) ||
      (!['GET', 'HEAD'].includes(method) && req.headers.origin !== origin) ||
      (path.startsWith('/api/') &&
        req.headers['sec-fetch-site'] === 'cross-site')
    ) {
      send(403, { error: '请从 BuildLens 站点操作。' })
      return
    }
    try {
      if (!path.startsWith('/api/')) {
        if (!['GET', 'HEAD'].includes(method)) {
          send(405)
          return
        }
        const file =
          /^\/(?:assets\/[\w.-]+\.(?:js|css)|art\/[a-z0-9-]+\.svg|catalog\/(?:tools|lessons)\.json|mark\.svg)$/.test(
            path,
          )
            ? path.slice(1)
            : /^\/(?:index\.html|research|library|compare|evidence|lab|ideas|plan|pricing|pains|sources|(?:case|report)\/[a-zA-Z0-9-]+)?$/.test(
                  path,
                )
              ? 'index.html'
              : ''
        if (!file) {
          send(404)
          return
        }
        const content = await readFile(join(root, file))
        res.writeHead(200, {
          'Content-Type': types[file.split('.').pop()!] + '; charset=utf-8',
        })
        if (file === 'index.html' && icp) {
          res.end(
            content
              .toString('utf8')
              .replace(
                '</body>',
                '<footer class="filing"><a href="https://beian.miit.gov.cn/" target="_blank" rel="noreferrer">' +
                  icp +
                  '</a></footer></body>',
              ),
          )
        } else res.end(content)
        return
      }
      if (req.url !== path) {
        send(400)
        return
      }
      const token =
        req.headers.cookie
          ?.split(';')
          .map((s) => s.trim())
          .find((s) => s.startsWith(ownerCookie + '='))
          ?.slice(ownerCookie.length + 1) || ''
      const id = hash(token).toString('hex')
      for (const [sid, end] of sessions) if (end <= clock()) revokeSession(sid)
      if (method === 'GET' && path === '/api/session') {
        send(200, { signedIn: valid(id) })
        return
      }
      if (method === 'POST' && path === '/api/login') {
        const body = await json(req, 1024)
        failures = failures.filter((at) => at > clock() - 60000)
        if (failures.length >= 8) {
          res.setHeader('Retry-After', '60')
          send(429, { error: '尝试次数过多，请一分钟后再试。' })
          return
        }
        if (
          typeof body.code !== 'string' ||
          !timingSafeEqual(hash(body.code.trim()), ownerHash)
        ) {
          failures.push(clock())
          send(401, { error: '访问码不正确，请检查后再试。' })
          return
        }
        revokeSession(id)
        if (sessions.size >= 16) revokeSession(sessions.keys().next().value!)
        const raw = randomBytes(32).toString('base64url')
        sessions.set(hash(raw).toString('hex'), clock() + sessionLife * 1000)
        res.setHeader(
          'Set-Cookie',
          ownerCookie + '=' + raw + cookieOptions + '; Max-Age=' + sessionLife,
        )
        send(200, { signedIn: true })
        return
      }
      if (method === 'POST' && path === '/api/logout') {
        revokeSession(id)
        res.setHeader('Set-Cookie', [
          ownerCookie + '=' + cookieOptions + '; Max-Age=0',
          'bl_session=; Path=/api; HttpOnly; SameSite=Strict; Max-Age=0' +
            (secure ? '; Secure' : ''),
        ])
        send(200, { signedIn: false })
        return
      }
      if (!valid(id)) {
        send(401, { error: '请先进入私人空间。' })
        return
      }
      if (/^\/api\/feeds\/(?:show|create|ruanyf)$/.test(path)) {
        if (method !== 'GET') {
          send(405, { error: '请使用来源列表读取。' })
          return
        }
        try {
          const result = await feed(path.split('/')[3])
          if (!valid(id)) send(401, { error: '请重新进入私人空间。' })
          else send(200, result)
        } catch {
          send(503, {
            error: '暂时读不到这个来源。可以查看原站或已收录的精选。',
          })
        }
        return
      }
      if (path === '/api/opportunity') {
        if (method !== 'POST') {
          send(405, { error: '请在方案页确认发送。' })
          return
        }
        const epoch = generation
        const allowed = () => epoch === generation && valid(id)
        const payload = await json(req, (onceRequest ? 64 : 32) * 1024)
        if (!allowed()) {
          send(403, { error: '登录或千问设置已变更，请重新确认。' })
          return
        }
        let secret = '',
          workspace = ''
        if (onceRequest) {
          secret = typeof payload.key === 'string' ? payload.key.trim() : ''
          if (!secret || !validKey(secret)) {
            send(422, { error: '请粘贴完整的百炼北京 API Key。未发起调用。' })
            return
          }
          if (
            payload.workspaceId !== undefined &&
            (typeof payload.workspaceId !== 'string' ||
              (payload.workspaceId !== '' &&
                !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(
                  payload.workspaceId,
                )))
          ) {
            send(422, { error: '请核对北京业务空间 ID。未发起调用。' })
            return
          }
          workspace = String(payload.workspaceId || '')
          delete payload.workspaceId
          delete payload.key
        }
        const reply = await opportunity.run(
          payload,
          id,
          onceRequest ? secret : data.getKey(),
          allowed,
          workspace,
        )
        if (!allowed())
          send(403, { error: '登录或千问设置已变更，请先核对用量。' })
        else send(reply.status, reply.body)
        return
      }
      if (path === '/api/library') {
        if (method === 'GET') {
          const etag = '"' + data.revision() + '"'
          res.setHeader('ETag', etag)
          if (req.headers['if-none-match'] === etag) {
            res.writeHead(304).end()
            return
          }
          send(200, data.read())
          return
        }
        if (method !== 'PUT') {
          send(405)
          return
        }
        const body = await json(req, 24 * 1024 * 1024 + 4096)
        if (!valid(id)) {
          send(401)
          return
        }
        if (
          typeof body.revision !== 'number' ||
          !Number.isSafeInteger(body.revision) ||
          body.revision < 0
        )
          throw new BadInput(422)
        const result = data.write(body.revision, body.db)
        if (result) send(200, result)
        else send(409, { error: '另一台设备已更新资料，未覆盖云端内容。' })
        return
      }
      if (path === '/api/connection') {
        if (onceRequest) {
          send(403, { error: '本机不保存密钥。' })
          return
        }
        if (method !== 'PUT' && method !== 'DELETE') {
          send(405)
          return
        }
        const body = await json(req, 2048)
        if (!valid(id)) {
          send(401)
          return
        }
        if (body.confirm !== true) throw new BadInput(422)
        const key = typeof body.key === 'string' ? body.key.trim() : ''
        if ((method === 'PUT' && !key) || (method === 'DELETE' && key))
          throw new BadInput(422)
        data.setKey(key)
        opportunity.revoke()
        api.dispose()
        api = makeProvider()
        send(200, { configured: !!key })
        return
      }
      await context.run(id, () => api(req, res))
    } catch (err) {
      if (res.headersSent) {
        res.end()
        return
      }
      const code =
        err instanceof BadInput
          ? err.code
          : err instanceof CloudInputError
            ? 422
            : 500
      send(code, {
        error:
          code === 413
            ? '超过文件大小限制。'
            : code === 422 && path === '/api/connection'
              ? '请检查北京地域 API Key 格式和完整性。'
              : code === 422
                ? '资料未通过校验，请检查内容。'
                : '请求未完成，请稍后重试。',
      })
    }
  }
  return {
    handler,
    close() {
      generation++
      opportunity.close()
      api.dispose()
      sessions.clear()
      data.close()
    },
  }
}
