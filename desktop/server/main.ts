import { createLive } from './live'
import { createQwenSearch } from './qwenSearch'
import { readFile } from 'node:fs/promises'
import { spawn } from 'node:child_process'
import { createHmac, randomBytes } from 'node:crypto'
import {
  chmodSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  renameSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import { createServer, request, type ServerResponse } from 'node:http'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { createOpportunity } from './opportunity'
import { createResearch, projectCandidates } from './research'
import { recover } from './recover'
import { localPlan } from './localPlan'
import { online } from './web'
import { makePDF } from '../src/pdfServer'
import { gzipSync } from 'node:zlib'
import { readFeed } from './feeds'
process.umask(0o077)
const address = '127.0.0.1'
const port = 4337
const origin = 'http://' + address + ':' + port
const site = origin + '/'
const root = fileURLToPath(new URL('../dist/', import.meta.url))
const dir = join(homedir(), 'Library', 'Application Support', 'BuildLens Atlas Public')
const pidfile = join(dir, 'desktop31.pid')
const control = '/_buildlens_atlas/'
const unavailable =
  '本机端口 ' +
  port +
  ' 已被占用或无法确认服务身份。请检查端口，其他程序会继续运行。'

type Instance = { pid: number; token: string }

mkdirSync(dir, { recursive: true, mode: 0o700 })
if (!lstatSync(dir).isDirectory() || lstatSync(dir).uid !== process.getuid?.())
  throw Error('运行目录不可用')
function privateFile(file: string) {
  const stat = lstatSync(file, { throwIfNoEntry: false })
  if (!stat) return false
  if (
    !stat.isFile() ||
    stat.nlink !== 1 ||
    stat.size > 1024 ||
    stat.uid !== process.getuid?.()
  )
    throw Error()
  return true
}

function runningInstance(file = pidfile): Instance | undefined {
  try {
    if (!privateFile(file)) return
    const { pid, token } = JSON.parse(readFileSync(file, 'utf8'))
    if (
      Number.isSafeInteger(pid) &&
      pid > 0 &&
      typeof token === 'string' &&
      /^[a-f0-9]{64}$/.test(token)
    )
      return { pid, token }
  } catch {
    /* A missing or invalid PID file does not identify any process. */
  }
}

// A challenge verifies that the HTTP listener owns this user's PID file.
// The token stays local. Stale PID files never cause signals to other processes.
function proof(instance: Instance, challenge: string) {
  return createHmac('sha256', instance.token)
    .update(instance.pid + ':' + challenge)
    .digest('hex')
}

function command(
  stop?: Instance,
  prior?: Instance,
): Promise<'ours' | 'free' | 'unknown'> {
  return new Promise((resolve) => {
    const nonce = randomBytes(16).toString('hex')
    const req = request(
      {
        hostname: address,
        port: prior ? 4336 : port,
        agent: false,
        method: stop ? 'POST' : 'GET',
        path: control + (stop ? 'stop' : 'health'),
        signal: AbortSignal.timeout(1200),
        headers: {
          'X-Studio-Nonce': nonce,
          ...(stop ? { 'X-Studio-Stop': proof(stop, 'stop:' + nonce) } : {}),
        },
      },
      (res) => {
        // A successful stop may already have removed its PID file.
        const owner = prior ?? stop ?? runningInstance()
        const ok =
          owner &&
          res.statusCode === 204 &&
          res.headers['x-studio-pid'] === String(owner.pid) &&
          res.headers['x-studio-proof'] === proof(owner, nonce)
        res.destroy()
        resolve(ok ? 'ours' : 'unknown')
      },
    )
    req.once('error', (e: NodeJS.ErrnoException) =>
      resolve(e.code === 'ECONNREFUSED' ? 'free' : 'unknown'),
    )
    req.end()
  })
}

async function launch(link = false) {
  const status = await command()
  if (status === 'ours') return true
  if (status !== 'free') throw Error(unavailable)
  const child = spawn(
    process.execPath,
    [fileURLToPath(import.meta.url), link ? 'serve-linked' : 'serve'],
    {
      detached: true,
      stdio: 'ignore',
      env: { HOME: homedir(), NODE_NO_WARNINGS: '1' },
    },
  )
  let failed = false
  child.once('error', () => {
    failed = true
  })
  child.unref()
  for (let i = 0; i < 60; i++) {
    await sleep(100)
    if ((await command()) === 'ours') return true
    if (failed || child.exitCode !== null || child.signalCode) break
  }
  if (child.exitCode === 2) throw Error(unavailable)
  throw Error('启动未完成。请检查解压目录、预览资料目录和本机端口。')
}

async function stop() {
  const status = await command()
  if (status === 'free') {
    console.log('BuildLens 本机预览已停止。')
    return
  }
  const instance = runningInstance()
  if (status !== 'ours' || !instance || (await command(instance)) !== 'ours')
    throw Error(unavailable)
  for (let i = 0; i < 60; i++) {
    await sleep(100)
    if (runningInstance()?.token !== instance.token) {
      console.log('BuildLens 本机预览已停止，资料保留在这台 Mac。')
      return
    }
  }
  throw Error('服务仍在停止中，请稍后重试。')
}

// Public build uses the local keyword matcher without external weights.
function embedding() {
  return {
    active: () => false,
    close: () => {},
    search: async (_q: string, _pairs?: string[]): Promise<any[]> => [],
  }
}
// One-time in-place upgrade. A signed challenge binds this to a specific
// already running local 3.0 process. Never forward credentials or read them.
// Normal launches are completely standalone.
function previousSession(link: boolean) {
  let owner = link ? runningInstance(join(dir, 'preview.pid')) : undefined
  async function active() {
    if (!owner) return false
    if ((await command(undefined, owner)) !== 'ours') {
      owner = undefined
      return false
    }
    return true
  }
  const query = async (
    path: 'ready' | 'connection' | 'live',
    data?: unknown,
  ) => {
    if (!(await active())) return
    const oldOrigin = 'http://127.0.0.1:4336'
    return fetch(oldOrigin + '/api/' + path, {
      method: data ? 'POST' : 'GET',
      redirect: 'error',
      signal: AbortSignal.timeout(path === 'live' ? 290000 : 2500),
      headers: {
        Origin: oldOrigin,
        'Content-Type': 'application/json',
        'X-BuildLens': 'atlas',
      },
      body: data ? JSON.stringify(data) : undefined,
    })
  }
  async function release() {
    if (!owner) return
    const res = await query('connection', { forget: true })
    if (res && !res.ok) throw Error('旧版没有确认断开')
    await res?.body?.cancel()
    owner = undefined
  }
  return {
    async ready() {
      try {
        const res = await query('ready')
        return !!(res?.ok && (await res.json()).connected)
      } catch {
        return false
      }
    },
    async run(data: any) {
      if (
        !data ||
        'key' in data ||
        'workspace' in data ||
        data.confirmed !== true
      )
        return
      const res = await query('live', data)
      if (res) return { body: await res.json(), status: res.status }
    },
    release,
  }
}
function serve(link = false) {
  const previous = previousSession(link)
  const instance = { pid: process.pid, token: randomBytes(32).toString('hex') }
  let closing = false
  let engine: ReturnType<typeof embedding> | undefined
  const ai = createOpportunity()
  const extraSearch = createQwenSearch()
  const live = createLive()
  let connection: { key: string; workspace?: string } | undefined
  const assets = new Map<
    string,
    { type: string; buffer: Buffer; zip: Buffer }
  >()
  for (const [name, type] of Object.entries({
    'index.html': 'text/html',
    'atlas.js': 'text/javascript',
    'atlas.css': 'text/css',
    'catalog.json': 'application/json',
    'globe.svg': 'image/svg+xml',
    'mark.svg': 'image/svg+xml',
  })) {
    const buf = readFileSync(join(root, name))
    assets.set('/' + name, {
      type,
      buffer: buf,
      zip: gzipSync(buf, { level: 4 }),
    })
  }
  const rows = JSON.parse(assets.get('/catalog.json')!.buffer.toString())
  const research = createResearch(
    rows,
    (q, pairs) => engine?.search(q, pairs) ?? Promise.resolve([]),
  )
  const server = createServer(
    { requestTimeout: 15000, headersTimeout: 8000 },
    async (req, res) => {
      const path = (req.url || '').split('?')[0]
      const send = (obj: unknown, status = 200) =>
        res
          .writeHead(status, {
            'Content-Type': 'application/json;charset=utf-8',
          })
          .end(JSON.stringify(obj))
      res.setHeader('Cache-Control', 'no-store')
      res.setHeader('Referrer-Policy', 'no-referrer')
      res.setHeader('X-Content-Type-Options', 'nosniff')
      res.setHeader(
        'Content-Security-Policy',
        "default-src 'none'; connect-src 'self'; img-src 'self' data: blob:; media-src blob:; script-src 'self'; style-src 'self' 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
      )
      if (
        closing ||
        req.headers.host !== address + ':' + port ||
        (req.headers.origin && req.headers.origin !== origin)
      ) {
        res.writeHead(403).end()
        return
      }
      if (path.startsWith(control)) {
        const nonce = req.headers['x-studio-nonce']
        const status = false
        const stopping = path === control + 'stop' && req.method === 'POST'
        if (
          req.headers.origin !== undefined ||
          typeof nonce !== 'string' ||
          !/^[a-f0-9]{32}$/.test(nonce) ||
          (stopping
            ? req.headers['x-studio-stop'] !== proof(instance, 'stop:' + nonce)
            : (!status && path !== control + 'health') || req.method !== 'GET')
        ) {
          res.writeHead(403).end()
          return
        }
        if (stopping) res.once('finish', close)
        res
          .writeHead(204, {
            'X-Studio-Pid': instance.pid,
            'X-Studio-Proof': proof(instance, nonce),
          })
          .end()
        return
      }
      try {
        if (req.method === 'GET') {
          const name = path === '/' ? '/index.html' : path
          const asset = assets.get(name)
          if (asset && name !== '/catalog.json') {
            const body = await readFile(join(root, name.slice(1)))
            res
              .writeHead(200, { 'Content-Type': asset.type + ';charset=utf-8' })
              .end(body)
            return
          }
          if (asset) {
            const zip = /\bgzip\b/.test(req.headers['accept-encoding'] || '')
            if (zip) res.setHeader('Content-Encoding', 'gzip')
            res
              .writeHead(200, { 'Content-Type': asset.type + ';charset=utf-8' })
              .end(zip ? asset.zip : asset.buffer)
            return
          }
          if (path === '/api/ready') {
            send({
              semantic: engine?.active() || false,
              connected: !!connection || (await previous.ready()),
            })
            return
          }
        }
        if (
          req.method !== 'POST' ||
          req.headers.origin !== origin ||
          req.headers['x-buildlens'] !== 'atlas' ||
          req.headers['content-type']?.split(';')[0] !== 'application/json'
        ) {
          res.writeHead(403).end()
          return
        }
        let length = 0
        const parts = []
        for await (const part of req) {
          length += part.length
          if (length > (path === '/api/pdf' ? 450000 : 45000)) throw Error()
          parts.push(part)
        }
        const body = JSON.parse(Buffer.concat(parts).toString('utf-8'))
        if (
          path === '/api/semantic' &&
          typeof body.q === 'string' &&
          body.q.trim()
        ) {
          const matches = await engine?.search(body.q.slice(0, 1200))
          send({ matches: matches || [] })
          return
        }
        if (path === '/api/projects') {
          send(await projectCandidates(body, rows))
          return
        }
        if (path === '/api/connection') {
          if (body?.forget === true) {
            await previous.release()
            connection = undefined
            send({ connected: false })
            return
          }
          if (
            typeof body?.key !== 'string' ||
            !/^sk-[a-zA-Z0-9._-]{15,490}$/.test(body.key) ||
            (body.workspace !== undefined &&
              (typeof body.workspace !== 'string' ||
                !/^(?!sk-)[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(
                  body.workspace,
                )))
          ) {
            send({ error: '密钥或业务空间格式有误。' }, 422)
            return
          }
          await previous.release()
          connection = { key: body.key, workspace: body.workspace }
          send({ connected: true })
          return
        }
        if (path === '/api/live') {
          if (!connection) {
            const result = await previous.run(body)
            if (result) {
              if (!closing) send(result.body, result.status)
              return
            }
            send({ error: '本机服务已断开千问。请重新连接。' }, 401)
            return
          }
          const result = await live.run({ ...body, ...connection })
          if (!closing) send(result.body, result.status)
          return
        }
        if (path === '/api/source-search') {
          const reply = await extraSearch.run(body)
          if (!closing) send(reply.body, reply.status)
          return
        }
        if (path === '/api/research') {
          send(await research(body))
          return
        }
        if (path === '/api/local-plan') {
          const local = await localPlan(body.request)
          if (!closing) send(local.body, local.status)
          return
        }
        if (path === '/api/web' && typeof body.topic === 'string') {
          send(await online(body.topic))
          return
        }
        if (
          path === '/api/feed' &&
          ['create', 'show', 'ruanyf'].includes(body.channel)
        ) {
          send(await readFeed(body.channel))
          return
        }
        if (path === '/api/pdf') {
          const pdf = await makePDF(body)
          res
            .writeHead(200, {
              'Content-Type': 'application/pdf',
              'Content-Disposition': 'attachment; filename="BuildLens.pdf"',
            })
            .end(pdf)
          return
        }
        if (path === '/api/opportunity') {
          if (
            !/^sk-[a-zA-Z0-9._-]{15,490}$/.test(body.key || '') ||
            typeof body.key !== 'string'
          ) {
            send({ error: '请检查百炼密钥。' }, 422)
            return
          }
          const reply = await ai.run(
            body.request,
            'local',
            body.key,
            () => !closing,
            body.workspace || undefined,
          )
          if (closing) return
          const final = await recover(body.request, reply)
          if (!closing) send(final.body, final.status)
          return
        }
        res.writeHead(404).end()
      } catch {
        if (!res.headersSent)
          send({ error: '未完成这次操作，请检查输入或稍后重试。' }, 422)
      }
    },
  )
  function close() {
    if (closing) return
    closing = true
    engine?.close()
    ai.close()
    extraSearch.close()
    connection = undefined
    void previous.release().catch(() => {})
    live.close()
    server.close(() => {
      if (runningInstance()?.token === instance.token) unlinkSync(pidfile)
    })
    setTimeout(() => server.closeAllConnections(), 3200).unref()
  }
  server.once('error', () => {
    process.exitCode = 2
    console.error(unavailable)
  })
  server.listen(port, address, () => {
    const tmp = pidfile + '.' + randomBytes(8).toString('hex')
    writeFileSync(tmp, JSON.stringify(instance), { mode: 0o600, flag: 'wx' })
    renameSync(tmp, pidfile)
    engine = embedding()
    process.once('SIGTERM', close)
    process.once('SIGINT', close)
    console.log('BuildLens 研究台已启动 ' + site)
  })
}
try {
  switch (process.argv[2] ?? 'serve') {
    
    case 'start':
      await launch(false)
      console.log('BuildLens 本机预览已就绪 ' + site)
      break
    case 'stop':
      await stop()
      break
    
    case 'serve':
      serve(false)
      break
    default:
      throw Error('用法为 node dist/server.mjs start 或 stop。')
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : '操作失败。')
  process.exitCode = 1
}
