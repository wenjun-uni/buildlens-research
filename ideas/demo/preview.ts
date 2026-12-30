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
import { createCloud, hash } from '../server/cloud'
import { CloudData } from '../server/cloudData'

process.umask(0o077)
const address = '127.0.0.1'
const port = 4320
const origin = 'http://' + address + ':' + port
const site = origin + '/preview'
const root = fileURLToPath(new URL('../dist/', import.meta.url))
const dir = join(
  homedir(),
  'Library',
  'Application Support',
  'BuildLens Ideas Public',
)
const pidfile = join(dir, 'preview.pid')
const control = '/_buildlens_ideas/'
const unavailable =
  '本机端口 ' +
  port +
  ' 已被占用或无法确认服务身份。请检查端口，其他程序会继续运行。'

type Instance = { pid: number; token: string }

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

function openLibrary() {
  mkdirSync(dir, { recursive: true, mode: 0o700 })
  const stat = lstatSync(dir)
  if (!stat.isDirectory() || stat.uid !== process.getuid?.()) throw Error()
  chmodSync(dir, 0o700)
  const keyFile = join(dir, 'local.key')
  if (privateFile(keyFile)) {
    chmodSync(keyFile, 0o600)
  } else {
    // If the user moved only the SQLite file, never replace the missing key.
    if (lstatSync(join(dir, 'buildlens.sqlite'), { throwIfNoEntry: false }))
      throw Error()
    writeFileSync(keyFile, randomBytes(32), { mode: 0o600, flag: 'wx' })
  }
  const data = new CloudData(dir, readFileSync(keyFile))
  if (data.getKey()) {
    data.close()
    throw Error()
  }
  return data
}

function runningInstance(): Instance | undefined {
  try {
    if (!privateFile(pidfile)) return
    const { pid, token } = JSON.parse(readFileSync(pidfile, 'utf8'))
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

function command(stop?: Instance): Promise<'ours' | 'free' | 'unknown'> {
  return new Promise((resolve) => {
    const nonce = randomBytes(16).toString('hex')
    const req = request(
      {
        hostname: address,
        port,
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
        const owner = stop ?? runningInstance()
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

async function launch() {
  const status = await command()
  if (status === 'ours') return true
  if (status !== 'free') throw Error(unavailable)
  const child = spawn(
    process.execPath,
    [fileURLToPath(import.meta.url), 'serve'],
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

function enter(res: ServerResponse) {
  const nonce = randomBytes(16).toString('hex')
  res.writeHead(200, {
    'Content-Type': 'text/html;charset=UTF-8',
    'Content-Security-Policy':
      "default-src 'none';connect-src 'self';frame-ancestors 'none';script-src 'nonce-" +
      nonce +
      "'",
  })
  res.end(`<!doctype html><html lang="zh-CN"><meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <title>BuildLens · 本机预览</title><p>正在进入本机预览…</p>
    <script nonce="${nonce}">
    (async()=>{
      const active = async () => (await (await fetch('/api/session')).json()).signedIn
      if (!await active()) {
        const login=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code:'preview'})})
        if (!login.ok || !await active()) throw Error()
      }
      location.replace(location.hash === '#first-client' ? '/ideas#first-client' : '/ideas')
    })().catch(()=>document.querySelector('p').textContent='无法进入，请允许本机站点使用 Cookie 后刷新页面。')
    </script></html>`)
}

function serve() {
  const instance = { pid: process.pid, token: randomBytes(32).toString('hex') }
  const nativeRequest = globalThis.fetch
  // Only the one-shot handler receives this capability. No arbitrary URLs, no retries.
  const onceRequest: typeof fetch = async (endpoint, init) => {
    if (
      typeof endpoint !== 'string' ||
      init?.method !== 'POST' ||
      !/^https:\/\/(?:dashscope\.aliyuncs\.com|[a-z0-9-]{1,63}\.cn-beijing\.maas\.aliyuncs\.com)\/api\/v1\/services\/aigc\/text-generation\/generation$/.test(
        endpoint,
      )
    )
      throw Error('仅支持百炼北京接口')
    return nativeRequest(endpoint, { ...init, redirect: 'error' })
  }
  let last: { at: number; status: number } | null = null
  const deny = async (): Promise<never> => {
    throw Error('本机预览禁止联网调用')
  }
  globalThis.fetch = deny
  let cloud: ReturnType<typeof createCloud> | undefined
  let closing = false
  const server = createServer((req, res) => {
    const path = (req.url || '').split('?')[0]
    res.setHeader('Cache-Control', 'no-store')
    if (
      !cloud ||
      closing ||
      req.headers.host !== address + ':' + port ||
      (req.headers.origin !== undefined && req.headers.origin !== origin)
    ) {
      res.writeHead(403).end()
      return
    }
    if (path.startsWith(control)) {
      const nonce = req.headers['x-studio-nonce']
      const status = path === control + 'analysis' && req.method === 'GET'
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
      if (status) {
        res
          .writeHead(200, { 'Content-Type': 'application/json' })
          .end(JSON.stringify({ last }))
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
    if (path === '/catalog/yc.json' && req.method === 'GET') {
      readFile(fileURLToPath(new URL('../data/yc.json', import.meta.url)))
        .then((body) =>
          res
            .writeHead(200, {
              'Content-Type': 'application/json',
              'X-Content-Type-Options': 'nosniff',
            })
            .end(body),
        )
        .catch(() => res.writeHead(404).end())
      return
    }
    if (path === '/preview' && req.method === 'GET') return enter(res)
    // Never instantiate a browser-side provider session shared with other ports.
    if (path === '/api/capabilities' && req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'application/json' }).end(
        JSON.stringify({
          research: false,
          transcription: false,
          researchModel: '',
          transcribeModel: '',
          maxSeconds: 600,
          issue: '可在灵感雷达单次调用千问，研究与转写未启用。',
        }),
      )
      return
    }
    if (
      path === '/api/opportunity' &&
      req.method === 'POST' &&
      req.url === path
    ) {
      res.once('finish', () => {
        last = { at: Date.now(), status: res.statusCode }
      })
      void cloud.handler(req, res)
      return
    }
    if (
      path.startsWith('/api/') &&
      !(
        req.method === 'GET' &&
        /^\/api\/feeds\/(?:show|create|ruanyf)$/.test(path)
      ) &&
      !['/api/session', '/api/login', '/api/library'].includes(path)
    ) {
      res
        .writeHead(403, { 'Content-Type': 'application/json' })
        .end(JSON.stringify({ error: '本机预览已关闭模型调用' }))
      return
    }
    void cloud.handler(req, res)
  })
  function close() {
    if (closing) return
    closing = true
    server.close(() => {
      cloud?.close()
      if (runningInstance()?.token === instance.token) unlinkSync(pidfile)
    })
    setTimeout(() => server.closeAllConnections(), 3000).unref()
  }
  server.once('error', (e: NodeJS.ErrnoException) => {
    process.exitCode = e.code === 'EADDRINUSE' ? 2 : 1
    console.error(process.exitCode === 2 ? unavailable : '无法启动本机预览。')
  })
  // Bind before creating files so concurrent double-clicks cannot race initialization.
  server.listen(port, address, () => {
    try {
      if (!existsSync(join(root, 'index.html'))) throw Error()
      cloud = createCloud({
        origin,
        root,
        ownerHash: hash('preview'),
        data: openLibrary(),
        request: deny,
        onceRequest,
      })
      const tmp = pidfile + '.' + randomBytes(12).toString('hex')
      writeFileSync(tmp, JSON.stringify(instance), { flag: 'wx', mode: 0o600 })
      renameSync(tmp, pidfile)
      process.once('SIGINT', close)
      process.once('SIGTERM', close)
      console.log('BuildLens 本机预览已就绪 ' + site)
    } catch {
      console.error(
        '无法读取预览资料。请保留 local.key 与 buildlens.sqlite，并检查文件权限。',
      )
      process.exitCode = 1
      close()
    }
  })
}

try {
  switch (process.argv[2] ?? 'serve') {
    case 'start':
      await launch()
      console.log('BuildLens 本机预览已就绪 ' + site)
      break
    case 'stop':
      await stop()
      break
    case 'serve':
      serve()
      break
    default:
      throw Error('用法为 node demo/preview.mjs start 或 stop。')
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : '操作失败。')
  process.exitCode = 1
}
