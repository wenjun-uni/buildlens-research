import childProcess from 'node:child_process'
import { mkdtemp, rm } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Writable, Readable } from 'node:stream'
import { reportHtml, reportData, type ExportDoc } from './exports'

let rendering = false
class RendererError extends Error {}

export async function makePDF(doc: ExportDoc): Promise<Buffer> {
  if (rendering) throw Error('有一份 PDF 正在生成，请稍后再试。')
  if (Buffer.byteLength(JSON.stringify(doc)) > 2 * 1024 * 1024)
    throw Error('报告太大。')
  const html = reportHtml(reportData(doc))
  const chrome = [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    join(
      homedir(),
      'Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    ),
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
  ].find((p) => existsSync(p))
  if (!chrome) throw Error('未找到 Chrome。')
  rendering = true
  // A short-lived Chrome process may exit during startup or printing. A
  // fresh, isolated local renderer can retry once within the same deadline.
  // Invalid input and concurrent requests must never reach the retry loop.
  const deadline = performance.now() + 52000
  try {
    try {
      return await print(chrome, html, deadline)
    } catch (error) {
      if (
        !(error instanceof RendererError) ||
        deadline - performance.now() < 7000
      )
        throw error
      return await print(chrome, html, deadline)
    }
  } finally {
    rendering = false
  }
}

async function print(
  chrome: string,
  html: string,
  deadline: number,
): Promise<Buffer> {
  let profile = ''
  try {
    profile = await mkdtemp(join(tmpdir(), 'buildlens-print-'))
    const child = childProcess.spawn(
      chrome,
      [
        '--headless=new',
        '--no-first-run',
        '--no-default-browser-check',
        '--disable-background-networking',
        '--disable-component-update',
        '--disable-sync',
        '--disable-extensions',
        '--disable-breakpad',
        '--disable-crash-reporter',
        '--disable-default-apps',
        '--disable-domain-reliability',
        '--disable-client-side-phishing-detection',
        '--host-resolver-rules=MAP * ~NOTFOUND',
        '--remote-debugging-pipe',
        '--user-data-dir=' + profile,
        'about:blank',
      ],
      {
        stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'],
        env: {
          HOME: profile,
          TMPDIR: profile,
          LANG: 'zh_CN.UTF-8',
          PATH: '/usr/bin:/bin',
        },
      },
    )
    const write = child.stdio[3] as Writable,
      read = child.stdio[4] as Readable
    let id = 0,
      queue = '',
      done = false
    const jobs = new Map<
      number,
      { ok: (data: any) => void; fail: (e: Error) => void }
    >()
    const fail = () => {
      done = true
      for (const j of jobs.values())
        j.fail(new RendererError('无法完成 PDF 排版。'))
      jobs.clear()
    }
    const exit = new Promise<void>((resolve) => {
      child.once('error', () => {
        fail()
        resolve()
      })
      child.once('exit', () => {
        fail()
        resolve()
      })
    })
    write.on('error', fail)
    read.on('error', fail)
    read.on('end', fail)
    read.setEncoding('utf8')
    read.on('data', (chunk: string) => {
      queue += chunk
      if (queue.length > 96 * 1024 * 1024) {
        fail()
        return
      }
      let end = queue.indexOf('\0')
      while (end !== -1) {
        try {
          const reply = JSON.parse(queue.slice(0, end))
          const job = jobs.get(reply.id)
          if (job) {
            jobs.delete(reply.id)
            if (reply.error)
              job.fail(new RendererError('Chrome 无法生成 PDF。'))
            else job.ok(reply.result)
          }
        } catch {
          fail()
        }
        queue = queue.slice(end + 1)
        end = queue.indexOf('\0')
      }
    })
    function send(
      method: string,
      params: Record<string, unknown> = {},
      sessionId?: string,
    ) {
      if (done) throw new RendererError('Chrome 已结束。')
      const n = ++id
      return new Promise<any>((ok, fail) => {
        jobs.set(n, { ok, fail })
        write.write(JSON.stringify({ id: n, method, params, sessionId }) + '\0')
      })
    }
    const term = setTimeout(
      () => {
        fail()
        child.kill('SIGKILL')
      },
      Math.max(1, deadline - performance.now()),
    )
    try {
      const { targetId } = await send('Target.createTarget', {
        url: 'about:blank',
      })
      const { sessionId } = await send('Target.attachToTarget', {
        targetId,
        flatten: true,
      })
      const call = (method: string, params: Record<string, unknown> = {}) =>
        send(method, params, sessionId)
      await call('Network.enable')
      await call('Network.setBlockedURLs', { urls: ['*'] })
      await call('Network.emulateNetworkConditions', {
        offline: true,
        latency: 0,
        downloadThroughput: 0,
        uploadThroughput: 0,
      })
      await call('Page.enable')
      const { frameTree } = await call('Page.getFrameTree')
      // No navigations to disk, localhost or third party services. Only fixed print CSS and escaped text.
      await call('Page.setDocumentContent', {
        frameId: frameTree.frame.id,
        html,
      })
      await call('Runtime.evaluate', {
        expression: 'document.fonts.ready.then(()=>true)',
        awaitPromise: true,
        returnByValue: true,
      })
      const { data } = await call('Page.printToPDF', {
        printBackground: true,
        paperWidth: 8.2677,
        paperHeight: 11.6929,
        marginTop: 0.72,
        marginBottom: 0.8,
        marginLeft: 0.76,
        marginRight: 0.76,
        displayHeaderFooter: true,
        headerTemplate: '<span></span>',
        footerTemplate:
          '<div style="display:flex;width:100%;margin:0 19mm 6mm;justify-content:space-between;color:#506965;font:10px sans-serif;border-top:1px solid #ccd9d4;padding-top:8px"><span>BuildLens</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>',
      })
      if (typeof data !== 'string') throw new RendererError('PDF 内容无效。')
      const pdf = Buffer.from(data, 'base64')
      if (pdf.subarray(0, 5).toString() !== '%PDF-')
        throw new RendererError('PDF 内容无效。')
      return pdf
    } finally {
      // Chrome can stop responding after the PDF is ready. Bound shutdown
      // before awaiting Browser.close, including when the pipe breaks.
      const kill = setTimeout(() => {
        fail()
        if (child.exitCode === null && child.signalCode === null)
          child.kill('SIGKILL')
      }, 1200)
      if (!done)
        try {
          await send('Browser.close')
        } catch {}
      if (child.exitCode === null && child.signalCode === null) await exit
      clearTimeout(kill)
      clearTimeout(term)
    }
  } finally {
    if (profile)
      await rm(profile, {
        recursive: true,
        force: true,
        maxRetries: 3,
        retryDelay: 130,
      })
  }
}
