import { DraftPreview } from './DraftPreview'
import { useEffect, useRef, useState } from 'react'
import { Globe } from 'lucide-react'
import type { Role, Version } from './types'
import { type Input, inputIssue } from './researchModel'
import { safeUrl, validateCase } from './validate'
import { uid, saveFile, containsKey, hideKeys } from './utils'
import labels from '../data/labels.zh-CN.json'
export type Caps = {
  provider?: 'qwen'
  issue?: string
  research: boolean
  transcription: boolean
  researchModel: string
  transcribeModel: string
  maxSeconds: number
  mock?: boolean
}
type Job = {
  id: string
  status: string
  model?: string
  version?: Version
  calls?: { source: number; compose: number }
  usage?: unknown
  error?: string
}
const stages: Record<string, string> = {
  queued: '已排队',
  sourcing: '检索公开材料',
  composing: '正在依据已登记来源生成',
  validating: '校验结构与证据',
  ready: 'AI 草稿，待复核',
  partial: '缺少依据，尚未形成报告',
  failed: '服务失败',
  cancelled: '任务已取消',
}
const terminal = (s: string) =>
  ['ready', 'partial', 'failed', 'cancelled'].includes(s)
const session = 'bl-research'
function remember(job?: Job, parentId?: string) {
  try {
    if (!job) sessionStorage.removeItem(session)
    else
      sessionStorage.setItem(session, JSON.stringify({ id: job.id, parentId }))
  } catch {}
}
function recover() {
  try {
    const r = JSON.parse(sessionStorage.getItem(session) || 'null')
    if (r && /^[a-f0-9-]{36}$/.test(r.id)) return r
  } catch {}
}
export function Online({
  caps,
  input,
  role,
  disabled,
  save,
}: {
  caps: Caps
  input: Input
  role: Role
  disabled: boolean
  save: (v: Version, i: Input) => void
}) {
  const [topic, setTopic] = useState(''),
    [withText, include] = useState(false),
    [approved, setApproved] = useState('')
  const [saved] = useState(recover)
  const [job, setJob] = useState<Job | undefined>(() =>
    saved ? { id: saved.id, status: 'queued' } : undefined,
  )
  const [error, fail] = useState(''),
    [busy, wait] = useState(false),
    [retry, poll] = useState(0)
  const lock = useRef(false),
    snapshot = useRef<Input | undefined>(undefined)
  const url = safeUrl(input.project) ? input.project : undefined
  const payload = {
    question: input.question.trim(),
    project: topic.trim() || undefined,
    publicUrl: url,
    text: withText ? input.text : undefined,
    role,
    consent: true,
  }
  const unsafeTopic = containsKey(topic)
  const body = JSON.stringify(payload)
  const connected = caps.provider === 'qwen' && caps.research
  const signature = JSON.stringify([
    body,
    caps.provider,
    caps.researchModel,
    caps.research,
  ])
  const review = signature === approved
  const setReview = (ok: boolean) => setApproved(ok ? signature : '')
  useEffect(() => {
    setApproved('')
  }, [signature, disabled, caps])
  useEffect(() => {
    if (!job || terminal(job.status)) return
    let stop = false,
      timer = 0,
      delay = 350,
      failures = 0
    const id = job.id
    async function read() {
      try {
        const response = await fetch('/api/research/' + id, {
          redirect: 'error',
          signal: AbortSignal.timeout(10000),
        })
        if (stop) return
        if ([401, 403, 404].includes(response.status)) {
          fail('任务状态已失效。请核对用量，不会自动重新提交。')
          return
        }
        if (!response.ok) throw Error()
        const result: Job = await response.json()
        if (stop) return
        if (result.version?.case)
          validateCase(
            result.version.case,
            result.version.evidence.map((e) => e.url || ''),
          )
        setJob(result)
        fail('')
        failures = 0
        if (terminal(result.status)) return
      } catch {
        if (++failures >= 4) {
          if (!stop)
            fail('暂时无法读取结果。恢复网络后仅查询原任务，不会增加调用。')
          return
        }
      }
      if (!stop) {
        timer = window.setTimeout(read, delay)
        delay = Math.min(4000, delay * 1.6)
      }
    }
    read()
    return () => {
      stop = true
      clearTimeout(timer)
    }
  }, [job?.id, retry])
  async function submit() {
    if (
      lock.current ||
      job ||
      !review ||
      disabled ||
      !connected ||
      unsafeTopic ||
      inputIssue(input)
    )
      return
    lock.current = true
    wait(true)
    fail('')
    snapshot.current = input
    try {
      const res = await fetch('/api/research', {
        method: 'POST',
        redirect: 'error',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': uid(),
          'X-BuildLens-Provider': 'qwen',
        },
        body,
        signal: AbortSignal.timeout(15000),
      })
      const data = await res.json()
      if (!res.ok) {
        fail(data.error || '请求未被接受')
        return
      }
      remember(data, input.baseId)
      setJob(data)
    } catch {
      fail(
        '请求状态不明，可能已产生费用。未自动重试，请核对用量后再决定是否重试。',
      )
    } finally {
      setReview(false)
      wait(false)
      lock.current = false
    }
  }
  async function cancel() {
    try {
      const res = await fetch('/api/research/' + job?.id, {
        method: 'DELETE',
        redirect: 'error',
      })
      if (!res.ok) throw Error()
      poll((x) => x + 1)
    } catch {
      fail('取消状态未知，请重新查询。已发出的调用可能计费。')
    }
  }
  function clear() {
    remember()
    setJob(undefined)
    fail('')
    setReview(false)
    snapshot.current = undefined
  }
  if (!connected && !job) return null
  const v = job?.version
  return (
    <section className="panel fields online">
      <h2>
        <Globe size={21} /> 千问联网核查
      </h2>
      {caps.mock && <strong className="warn">模拟服务 · 仅供测试</strong>}
      {!job && connected && (
        <>
          <small>
            从中英文公开资料中核对来源。证据充分时生成 12
            维研究草稿，含国内适配建议。
          </small>
          <label>
            公开检索主题
            <input
              maxLength={120}
              placeholder="仅写项目名与公开关键词，不要粘贴私人材料"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
            />
          </label>
          {unsafeTopic && (
            <p className="warn" role="alert">
              检索主题含疑似密钥，请移除。请仅在「连接千问」设置中填写密钥。
            </p>
          )}
          {!containsKey(input.project) &&
            input.project &&
            !url &&
            input.project.length <= 120 &&
            !/[\r\n:/@?&#=]/.test(input.project) &&
            topic !== input.project && (
              <div>
                <button onClick={() => setTopic(input.project)}>
                  使用上方项目名
                </button>
              </div>
            )}
          <div>
            检索时只发送
            {url
              ? (topic.trim() ? '上面的主题和 ' : '公开链接 ') + url
              : '上面的主题'}
            。没有直接读取视频或登录页面。
          </div>
          {input.text && (
            <label>
              <input
                type="checkbox"
                checked={withText}
                onChange={(e) => include(e.target.checked)}
              />{' '}
              同意将补充材料用于生成草稿，不用于检索
            </label>
          )}
          <div className="hint">
            阿里云百炼（北京） · {caps.researchModel} · 最多检索 1 次、生成 1
            次。按实际用量计费，费用以百炼账单为准。转写单独确认。
            <br />
            生成时会发送公开检索内容、问题「{input.question || '请先填写'}
            」、检索结果、目标「
            {labels.roles[role]}」和 {withText ? input.text.length : 0}{' '}
            字补充材料。
          </div>
          {withText && (
            <details>
              <summary>查看将发送的补充材料</summary>
              <p className="pre">{input.text}</p>
            </details>
          )}
          <label>
            <input
              type="checkbox"
              disabled={unsafeTopic}
              checked={review}
              onChange={(e) => setReview(e.target.checked)}
            />{' '}
            已核对发送范围与调用次数，同意本次付费调用
          </label>
          <button
            className="primary"
            disabled={
              disabled ||
              busy ||
              unsafeTopic ||
              !review ||
              !input.question.trim() ||
              (!topic.trim() && !url) ||
              !!inputIssue(input)
            }
            onClick={submit}
          >
            {busy ? '提交中…' : '开始联网核查'}
          </button>
        </>
      )}
      {job && (
        <>
          <div role="status">
            <b>{stages[job.status]}</b>
            {job.version &&
              !terminal(job.status) &&
              ' · 已登记 ' + job.version.evidence.length + ' 条来源'}
            <br />
            {job.model}{' '}
            {job.calls &&
              ' · 检索 ' +
                job.calls.source +
                ' 次 · 生成 ' +
                job.calls.compose +
                ' 次'}
          </div>
          {job.usage && (
            <details>
              <summary>本次用量（空值表示未知）</summary>
              <pre className="pre">{JSON.stringify(job.usage, null, 2)}</pre>
            </details>
          )}
          {!terminal(job.status) && (
            <div className="row">
              <button onClick={cancel}>取消任务</button>
              <small>已发出的请求可能计费。</small>
            </div>
          )}
          {job.error && <div className="warn">{job.error}</div>}
          {v && (
            <>
              {v.case && <DraftPreview draft={v.case} role={role} />}
              <div>{v.gaps.join(' ')}</div>
              {v.evidence.map((e) => (
                <details key={e.id}>
                  <summary>
                    {e.id} · {e.sourceTitle}
                  </summary>
                  <p>
                    {e.locator} · {e.note}
                  </p>
                  {e.url && safeUrl(e.url) && (
                    <a href={e.url} target="_blank" rel="noreferrer">
                      打开原文 ↗
                    </a>
                  )}
                </details>
              ))}
              {terminal(job.status) && (
                <div className="row">
                  {snapshot.current?.text && !caps.mock && (
                    <small>
                      保存时，提交前填写的补充材料也会加入云端资料。录音文件不会保存。
                    </small>
                  )}
                  <button
                    className="primary"
                    disabled={!!caps.mock}
                    onClick={() => {
                      save(
                        v,
                        snapshot.current || {
                          project: '',
                          text: '',
                          question: v.case?.question || '恢复的研究任务',
                          baseId: saved?.parentId || '',
                        },
                      )
                      clear()
                    }}
                  >
                    {v.case ? '保存 AI 草稿' : '保存材料与缺口'}
                  </button>
                  <button
                    onClick={() => {
                      if (confirm('请检查是否含私人材料。确认导出？'))
                        saveFile(
                          'BuildLens-研究结果.json',
                          JSON.stringify(
                            v,
                            (_, value) =>
                              typeof value === 'string'
                                ? hideKeys(value)
                                : value,
                            2,
                          ),
                        )
                    }}
                  >
                    导出结果
                  </button>
                </div>
              )}
            </>
          )}
          {error && (
            <button
              onClick={() => {
                fail('')
                poll((x) => x + 1)
              }}
            >
              重新查询原任务
            </button>
          )}
          {(terminal(job.status) || error) && (
            <button
              onClick={() => {
                if (
                  confirm(
                    '将关闭结果，未保存的内容可能丢失，已发出的请求不会撤回。继续？',
                  )
                )
                  clear()
              }}
            >
              关闭本次任务
            </button>
          )}
        </>
      )}
      {error && (
        <div role="alert" className="warn">
          {error}
        </div>
      )}
    </section>
  )
}
