import { qwen, QWEN_MODEL } from './qwen'
import { aliAsr, ALI_ASR_MAX_SECONDS, ALI_ASR_MODEL } from './asr'
import { randomUUID, createHash } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { z } from 'zod'
import { type Config, type provider, ProviderError } from './provider'
import { safeUrl, validateCase } from '../src/validate'
import type { Version, Evidence } from '../src/types'
import { redact, containsKey } from '../src/utils'

type Options = {
  providerName?: 'qwen' | 'openai'
  issue?: string
  origin?: string
  canCall?: () => boolean
  request?: typeof fetch
  config: Config
  live: boolean
  client?: ReturnType<typeof provider>
  timeout?: number
  ttl?: number
  maxSeconds?: number
}
type Job = {
  id: string
  status: string
  version?: Version
  error?: string
  code?: number
  usage: Record<string, unknown>
  calls: { source: number; compose: number }
  model: string
}
type Reply = [number, unknown]
type RecordEntry = {
  hash: string
  expires: number
  controller: AbortController
  job?: Job
  response?: Promise<Reply>
}
const researchInput = z.strictObject({
  question: z.string().trim().min(1).max(500),
  project: z.string().trim().min(1).max(120).optional(),
  publicUrl: z.string().refine(safeUrl).optional(),
  text: z.string().max(60000).optional(),
  role: z.enum(['nocode', 'developer', 'founder']),
  consent: z.literal(true),
})
const digest = (x: string | Buffer) =>
  createHash('sha256').update(x).digest('hex')
function failure(status: number, msg: string): never {
  throw new ProviderError(status, msg)
}
function errorInfo(e: unknown): [number, string] {
  if (e instanceof ProviderError) return [e.status, e.message]
  return [503, '服务未响应，请保留材料。已发出的请求可能计费，请勿重复提交。']
}
async function bytes(req: IncomingMessage, max: number) {
  if (Number(req.headers['content-length']) > max)
    failure(413, '文件或材料超过上限。')
  const chunks: Buffer[] = []
  let count = 0
  for await (const part of req.iterator({ destroyOnReturn: false })) {
    count += part.length
    if (count > max) failure(413, '文件或材料超过上限。')
    chunks.push(part)
  }
  return Buffer.concat(chunks)
}
const audioMax = 24_000_000
async function readClip(req: IncomingMessage, ct: string, maxSeconds: number) {
  if (!/^multipart\/form-data;\s*boundary=/i.test(ct))
    failure(400, '需要选段文件。')
  const raw = await bytes(req, audioMax + 4096)
  let f: FormData
  try {
    f = await new Response(new Uint8Array(raw), {
      headers: { 'content-type': ct },
    }).formData()
  } catch {
    failure(400, '无法解析选段。')
  }
  const file = f.get('file'),
    off = f.get('offset')
  if (
    [...f].length !== 3 ||
    f.get('consent') !== 'true' ||
    typeof off !== 'string' ||
    !/^\d{1,8}(?:\.\d{1,12})?$/.test(off) ||
    !(file instanceof Blob) ||
    file.type !== 'audio/wav'
  )
    failure(422, '需要确认选段、起点和 WAV 类型。')
  if (file.size >= audioMax || file.size > 44 + maxSeconds * 32000)
    failure(413, '选段超过转写限制。')
  // Accept only the canonical 44-byte header emitted by our encoder. No metadata or trailing chunks.
  const b = Buffer.from(await file.arrayBuffer())
  if (
    b.length <= 44 ||
    b.length % 2 ||
    b.toString('latin1', 0, 4) !== 'RIFF' ||
    b.readUInt32LE(4) !== b.length - 8 ||
    b.toString('latin1', 8, 16) !== 'WAVEfmt ' ||
    b.readUInt32LE(16) !== 16 ||
    b.readUInt16LE(20) !== 1 ||
    b.readUInt16LE(22) !== 1 ||
    b.readUInt32LE(24) !== 16000 ||
    b.readUInt32LE(28) !== 32000 ||
    b.readUInt16LE(32) !== 2 ||
    b.readUInt16LE(34) !== 16 ||
    b.toString('latin1', 36, 40) !== 'data' ||
    b.readUInt32LE(40) !== b.length - 44
  )
    failure(422, '选段格式不正确，请改为粘贴转写。')
  return { file, offset: Number(off), hash: digest(b) + ':' + Number(off) }
}
export function createApi({
  config,
  live,
  client,
  providerName = client ? 'openai' : 'qwen',
  request = fetch,
  issue = '',
  origin,
  canCall = () => true,
  timeout = 90000,
  ttl = 1800000,
  maxSeconds = 600,
}: Options) {
  if (origin !== undefined) {
    const site = new URL(origin)
    if (
      site.origin !== origin ||
      (site.protocol !== 'https:' &&
        !(site.protocol === 'http:' && site.hostname === '127.0.0.1'))
    )
      throw new Error('请配置正确的 HTTPS 站点地址。')
  }
  // A non-Qwen service must be a fully injected test double.
  if (providerName !== 'qwen' && !client) throw new Error('云端仅支持千问。')
  if (providerName === 'qwen')
    maxSeconds = Math.min(maxSeconds, ALI_ASR_MAX_SECONDS)
  let disposed = false
  function authorize() {
    if (disposed || !canCall())
      failure(403, '登录状态或千问连接已失效，请刷新后重新确认。')
  }
  // Audio encoding can yield between starting a stage and sending its request.
  const authorizedRequest: typeof fetch = (url, init) => {
    authorize()
    return request(url, init)
  }
  const service: ReturnType<typeof provider> = client ?? {
    ...qwen(config, authorizedRequest),
    ...aliAsr(config, authorizedRequest),
  }
  const enabled = live && !!config.apiKey.trim()
  const research =
    enabled &&
    (client ? !!config.researchModel : config.researchModel === QWEN_MODEL)
  const transcription =
    enabled &&
    (client
      ? !!config.transcribeModel
      : config.transcribeModel === ALI_ASR_MODEL)
  const caps = {
    research,
    transcription,
    maxSeconds,
    maxBytes: audioMax,
    maxCalls: { source: 1, compose: 1, transcribe: 1 },
    researchModel: research ? config.researchModel : '',
    transcribeModel: transcription ? config.transcribeModel : '',
    provider: providerName,
    mock: !!client || request !== fetch,
  }
  const entries = new Map<string, RecordEntry>(),
    sessions = new Map<string, number>()
  let active: RecordEntry | undefined
  let timer: NodeJS.Timeout | undefined
  const prune = () => {
    const now = Date.now()
    for (const [k, rec] of entries)
      if (rec.expires <= now) {
        rec.controller.abort()
        entries.delete(k)
      }
    for (const [sid, time] of sessions) if (time <= now) sessions.delete(sid)
    if (timer && !sessions.size && !entries.size) {
      clearInterval(timer)
      timer = undefined
    }
  }
  function dispose() {
    disposed = true
    clearInterval(timer)
    timer = undefined
    for (const rec of entries.values()) rec.controller.abort()
    entries.clear()
    sessions.clear()
    active = undefined
  }
  async function stage<T>(
    controller: AbortController,
    call: (signal: AbortSignal) => Promise<T>,
  ) {
    const signal = AbortSignal.any([
      controller.signal,
      AbortSignal.timeout(timeout),
    ])
    signal.throwIfAborted()
    authorize()
    return await Promise.race([
      call(signal),
      new Promise<never>((_, reject) =>
        signal.addEventListener(
          'abort',
          () =>
            reject(
              new ProviderError(
                504,
                '服务超时或已中止。请先核对用量，未自动追加请求。',
              ),
            ),
          { once: true },
        ),
      ),
    ])
  }
  async function run(rec: RecordEntry, body: z.infer<typeof researchInput>) {
    const job = rec.job!,
      controller = rec.controller
    let evidence: Evidence[] = []
    const version = (gaps: string[]): Version => ({
      id: randomUUID(),
      researchId: job.id,
      createdAt: new Date().toISOString(),
      status: 'partial',
      gaps,
      evidence,
    })
    try {
      job.status = 'sourcing'
      const source = await stage(controller, (s) => {
        job.calls.source++
        return service.source(
          [body.project, body.publicUrl].filter(Boolean).join(' '),
          s,
        )
      })
      job.usage.source = source.usage ?? null
      evidence = source.evidence
        .filter((e) => e.sourceKind === 'web' && e.url && safeUrl(e.url))
        .slice(0, 12)
      controller.signal.throwIfAborted()
      if (!evidence.length) {
        job.status = 'partial'
        job.version = version([
          '没有取得可回查的公开来源。请提供原始链接或文字，未生成报告。',
        ])
        return
      }
      job.version = version(['已登记来源，尚未生成草稿。'])
      // Allow cancellation at the boundary without creating any retry path.
      await new Promise((resolve) => setTimeout(resolve, 1200))
      controller.signal.throwIfAborted()
      job.status = 'composing'
      const result = await stage(controller, (s) => {
        job.calls.compose++
        return service.compose(body, evidence, s)
      })
      job.usage.compose = result.usage ?? null
      controller.signal.throwIfAborted()
      job.status = 'validating'
      let c
      try {
        c = validateCase(
          result.case,
          evidence.map((e) => e.url!),
        )
        if (
          c.sources.some(
            (s) => !evidence.some((e) => e.id === s.id && e.url === s.url),
          ) ||
          c.verdict.kind === 'unknown' ||
          !c.verdict.refs.length
        )
          throw Error()
      } catch {
        failure(422, '草稿结构或引用与登记的证据不符，请逐项复核。')
      }
      job.version = {
        ...version([
          '在线 AI 草稿，需人工逐条核查。未直接读取用户视频或登录页面。',
        ]),
        status: 'draft',
        case: c,
      }
      job.status = 'ready'
    } catch (e) {
      const [code, error] = errorInfo(e)
      if (controller.signal.aborted) {
        job.status = 'cancelled'
        job.version = version(['已取消，未发起后续调用。'])
      } else {
        job.code = code
        job.error = error
        job.version = version([error])
        job.status = code === 422 ? 'partial' : 'failed'
      }
    } finally {
      if (active === rec) active = undefined
    }
  }
  async function handle(req: IncomingMessage, res: ServerResponse) {
    const send = (status: number, data: unknown) => {
      res.writeHead(status, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
      })
      res.end(JSON.stringify(data))
    }
    try {
      if (disposed) failure(403, '连接已失效，请刷新页面。')
      prune()
      const path = req.url || '',
        method = req.method
      let sid = req.headers.cookie?.match(
        /(?:^|;\s*)bl_session=([a-f0-9-]{36})(?:;|$)/,
      )?.[1]
      if (
        (method !== 'GET' || req.headers.origin !== undefined) &&
        req.headers.origin !== (origin ?? 'http://' + req.headers.host)
      )
        failure(403, '请从当前站点发起操作。')
      if (path === '/api/capabilities' && method === 'GET') {
        if (!sid || !sessions.has(sid)) {
          sid = randomUUID()
          res.appendHeader(
            'Set-Cookie',
            'bl_session=' +
              sid +
              '; Path=/api; HttpOnly; SameSite=Strict' +
              (origin?.startsWith('https://') ? '; Secure' : ''),
          )
        }
        sessions.set(sid, Date.now() + ttl)
        timer ??= setInterval(prune, 30000).unref()
        send(200, { ...caps, issue })
        return
      }
      if (!sid || !sessions.has(sid))
        failure(403, '研究会话已失效，请刷新后核对状态。')
      sessions.set(sid, Date.now() + ttl)
      if (
        path.startsWith('/api/research/') &&
        (method === 'GET' || method === 'DELETE')
      ) {
        const id = path.slice('/api/research/'.length)
        const rec = Array.from(entries).find(
          ([k, r]) => k.startsWith(sid + ':') && r.job?.id === id,
        )?.[1]
        if (!rec?.job)
          failure(404, '任务已失效或不存在。请核对已发出的用量，不会自动重试。')
        if (method === 'DELETE' && active === rec) {
          rec.job.status = 'cancelled'
          rec.controller.abort()
        }
        send(200, rec.job)
        return
      }
      const audio = path === '/api/transcribe'
      if (method !== 'POST' || (!audio && path !== '/api/research'))
        failure(404, '未找到操作。')
      if (audio ? !caps.transcription : !caps.research)
        failure(503, '请先连接千问，或直接保存线索。')
      const chosen = req.headers['x-buildlens-provider']
      if ((providerName === 'qwen' || chosen) && chosen !== providerName)
        failure(409, '服务配置已改变，请刷新页面后重新核对发送范围。')
      const key = req.headers['idempotency-key']
      if (typeof key !== 'string' || !/^[a-zA-Z0-9_-]{8,128}$/.test(key))
        failure(400, '缺少有效的操作标识。')
      const slot = sid + ':' + key,
        ct = req.headers['content-type'] || ''
      let clip: Awaited<ReturnType<typeof readClip>> | undefined,
        input: z.infer<typeof researchInput> | undefined
      if (audio) clip = await readClip(req, ct, maxSeconds)
      else {
        if (!/^application\/json(?:;|$)/i.test(ct))
          failure(400, '仅接受 JSON。')
        const data = await bytes(req, 300000)
        let v: unknown
        try {
          v = JSON.parse(data.toString())
        } catch {
          failure(400, 'JSON 语法有误。')
        }
        const parsed = researchInput.safeParse(v)
        if (!parsed.success)
          failure(422, '请检查研究材料、公开链接与单次授权。')
        input = parsed.data
        if (
          (!input.project && !input.publicUrl) ||
          (input.project && /[\r\n\u0000-\u001f:/@?&#=]/.test(input.project))
        )
          failure(422, '请确认单一公开检索项目，勿粘贴整段材料。')
        for (const value of [input.project, input.question, input.text]) {
          if (!value) continue
          if (
            /\b(?:file:|javascript:|data:|localhost\b|127\.0\.0\.1|192\.168\.|10\.\d+\.\d+\.|172\.(?:1[6-9]|2\d|3[01])\.)/i.test(
              value,
            ) ||
            containsKey(value) ||
            redact(value).includes('[已隐藏凭据]') ||
            (
              value.match(/\b[a-z][\w+.-]*:\/\/[^\s，。！？；“”]*/gi) || []
            ).some((x) => !safeUrl(x))
          )
            failure(422, '已屏蔽非公开地址或敏感信息。')
        }
      }
      // A long upload can outlive either the owner login or this job session.
      authorize()
      if ((sessions.get(sid) ?? 0) <= Date.now())
        failure(403, '研究会话已失效，请刷新后核对状态。')
      const hash = clip?.hash || digest(JSON.stringify(input))
      const found = entries.get(slot)
      if (found) {
        if (found.hash !== hash) failure(409, '该操作标识已绑定其他输入。')
        if (found.job) send(202, { id: found.job.id, status: found.job.status })
        else send(...(await found.response!))
        return
      }
      if (active) failure(429, '另有在线任务正在执行，请稍后手动操作。')
      const rec: RecordEntry = {
        hash,
        expires: Date.now() + ttl,
        controller: new AbortController(),
      }
      active = rec
      entries.set(slot, rec)
      if (input) {
        rec.job = {
          id: randomUUID(),
          status: 'queued',
          calls: { source: 0, compose: 0 },
          usage: {},
          model: config.researchModel,
        }
        send(202, { id: rec.job.id, status: rec.job.status })
        void run(rec, input)
        return
      }
      rec.response = (async (): Promise<Reply> => {
        try {
          return [
            200,
            await stage(rec.controller, (s) =>
              service.transcribe(clip!.file, clip!.offset, s),
            ),
          ]
        } catch (e) {
          const [code, error] = errorInfo(e)
          return [code, { error }]
        } finally {
          if (active === rec) active = undefined
        }
      })()
      send(...(await rec.response))
    } catch (e) {
      const [code, error] = errorInfo(e)
      send(code, { error })
    }
  }
  return Object.assign(handle, { dispose })
}
