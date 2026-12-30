import {
  ArrowRight,
  CloudCheck,
  KeyRound,
  LogOut,
  X,
  ExternalLink,
  ShieldCheck,
  RefreshCw,
} from 'lucide-react'
import { useState, useRef, type FormEvent } from 'react'
import type { Caps } from './Online'
import './service.css'

export function SignIn({
  enter,
  expired = false,
}: {
  enter: () => void
  expired?: boolean
}) {
  const [error, fail] = useState('')
  const [busy, wait] = useState(false)
  const field = useRef<HTMLInputElement>(null)
  async function login(e: FormEvent) {
    e.preventDefault()
    if (busy || !field.current?.value.trim()) return
    wait(true)
    fail('')
    try {
      const request = fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: field.current.value }),
        signal: AbortSignal.timeout(12000),
        redirect: 'error',
      })
      field.current.value = ''
      const r = await request
      if (!r.ok || !(await r.json()).signedIn) {
        fail(
          r.status === 429
            ? '尝试次数过多，请一分钟后再试。'
            : '访问码不正确，请检查后再试。',
        )
        return
      }
      enter()
    } catch {
      fail('暂时无法连接，请检查网络后重试。')
    } finally {
      wait(false)
    }
  }
  return (
    <main className="signin">
      <div className="signin-box">
        <div className="signin-art" aria-hidden="true">
          <div className="brand">
            <img src="/mark.svg" alt="" width="32" height="32" />
            BuildLens
          </div>
          <div className="art-canvas">
            <div className="art-paper rear" />
            <div className="art-paper front">
              <div className="doc-title" />
              <div className="doc-line" />
              <div className="doc-line short" />
              <div className="art-chart">
                {[28, 46, 39, 66, 61, 89].map((v) => (
                  <i key={v} style={{ height: v + '%' }} />
                ))}
              </div>
            </div>
            <div className="art-cloud">
              <CloudCheck size={44} strokeWidth={1.75} />
            </div>
          </div>
          <span>从一条线索，到有出处的判断。</span>
        </div>
        <form onSubmit={login}>
          <div className="cloud-caption">
            <ShieldCheck size={17} /> BuildLens · 私人云空间
          </div>
          <h1>{expired ? '重新进入' : '欢迎回来'}</h1>
          <p>
            {expired
              ? '登录已过期。输入访问码，继续同步未保存的改动。'
              : '换台设备也能继续研究。报告、收藏和实验记录会同步到这里。'}
          </p>
          <label>
            私人访问码
            <input
              ref={field}
              autoComplete="current-password"
              type="password"
              required
              maxLength={128}
              disabled={busy}
              placeholder="输入建站时生成的访问码"
            />
          </label>
          {error && (
            <p role="alert" className="warn">
              {error}
            </p>
          )}
          <button type="submit" disabled={busy} className="primary">
            {busy ? '正在连接…' : '进入 BuildLens'}
            <ArrowRight size={17} />
          </button>
          <small>访问码用于登录。千问 API Key 请在进入后单独配置。</small>
        </form>
      </div>
    </main>
  )
}

export function ServiceInfo({
  caps,
  refresh,
  close,
  logout,
  lastSaved,
}: {
  caps: Caps
  refresh: () => Promise<boolean>
  close: () => void
  logout: () => Promise<boolean>
  lastSaved: string | null
}) {
  const configured = caps.research || caps.transcription
  const [editing, setEditing] = useState(false)
  const [message, say] = useState('')
  const [error, fail] = useState('')
  const [busy, wait] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  async function change(remove = false) {
    if (busy) return
    if (
      remove &&
      !confirm(
        '从云端移除千问密钥并停止后续调用？已发出的请求可能计费。报告和收藏会保留。',
      )
    )
      return
    if (!remove && !input.current?.value.trim()) {
      fail('请粘贴北京地域的 API Key。')
      return
    }
    if (
      !remove &&
      configured &&
      !confirm('更换密钥会结束正在处理的任务，已发出的请求可能计费。确定更换？')
    )
      return
    wait(true)
    say('')
    fail('')
    try {
      const task = fetch('/api/connection', {
        method: remove ? 'DELETE' : 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          confirm: true,
          key: remove ? undefined : input.current?.value.trim(),
        }),
        redirect: 'error',
        signal: AbortSignal.timeout(15000),
      })
      if (input.current) input.current.value = ''
      const r = await task
      if (!r.ok) {
        fail(
          r.status === 401
            ? '登录已过期，请重新进入。'
            : r.status === 422
              ? '密钥格式有误。请从百炼复制完整的新密钥。'
              : '暂时无法保存，请稍后重试。',
        )
        return
      }
      setEditing(false)
      if (!(await refresh())) throw Error()
      say(
        remove
          ? '已移除云端密钥。'
          : '已保存。前往「研究」，确认提交后才会调用千问。',
      )
    } catch {
      fail('连接中断，请刷新状态确认是否已保存。')
    } finally {
      wait(false)
    }
  }
  return (
    <>
      <div className="row between">
        <h2>私人云空间</h2>
        <button className="plain" aria-label="关闭" onClick={close}>
          <X size={20} />
        </button>
      </div>
      <div className={'connection-head' + (configured ? ' configured' : '')}>
        <KeyRound size={21} />
        <div>
          <b>
            通义千问 ·{' '}
            {caps.mock ? '模拟服务' : configured ? '已配置' : '待连接'}
          </b>
          <small>阿里云百炼 · 北京</small>
        </div>
      </div>
      <p>
        千问 Plus 联网查资料、生成 12 维报告。千问 ASR
        转写录音。百炼按实际用量收费。
      </p>
      {!configured || editing ? (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void change()
          }}
        >
          <div className="row between">
            <label htmlFor="connection-value">
              <b>百炼 API Key</b>
            </label>
            <a
              href="https://bailian.console.aliyun.com/cn-beijing/model/settings/api-key"
              target="_blank"
              rel="noreferrer"
            >
              前往百炼获取 <ExternalLink size={14} />
            </a>
          </div>
          <input
            id="connection-value"
            ref={input}
            type="password"
            autoComplete="off"
            spellCheck={false}
            required
            maxLength={512}
            disabled={busy}
            placeholder="粘贴新密钥，仅需一次"
          />
          <small>
            已发到聊天或公开页面的密钥请先在百炼重置。新密钥仅在服务器加密保存，其他设备登录后无需再次填写。
          </small>
          <div className="row connect-actions">
            <button type="submit" className="primary" disabled={busy}>
              {busy ? '保存中…' : '保存密钥'}
            </button>
            {editing && (
              <button
                type="button"
                onClick={() => {
                  setEditing(false)
                  fail('')
                }}
              >
                取消
              </button>
            )}
          </div>
        </form>
      ) : (
        <div className="row">
          <button
            onClick={() => {
              setEditing(true)
              say('')
            }}
          >
            更换密钥
          </button>
          <button disabled={busy} onClick={() => change(true)}>
            断开连接
          </button>
        </div>
      )}
      {message && (
        <p role="status" className="connection-ok">
          {message}
        </p>
      )}
      {error && (
        <p role="alert" className="warn">
          {error}
        </p>
      )}
      <p>
        <small>保存密钥不会调用模型。研究和转写会分别请你确认。</small>
      </p>
      <div className="service-bottom">
        <b>
          <CloudCheck size={18} /> 云端资料
        </b>
        <p>
          {lastSaved
            ? '上次保存于 ' + new Date(lastSaved).toLocaleString('zh-CN') + '。'
            : '已保存的资料会在你的设备间同步。'}{' '}
          原始录音与未保存的输入不会同步。
        </p>
        <div className="row between">
          <button
            className="plain"
            onClick={async () => {
              say('')
              fail('')
              if (await refresh()) say('已更新连接状态。')
              else fail('暂时无法刷新，请重试。')
            }}
          >
            <RefreshCw size={15} />
            刷新状态
          </button>
          <button
            className="plain"
            disabled={busy}
            onClick={async () => {
              if (!(await logout())) fail('未能退出，请检查网络并重试。')
            }}
          >
            <LogOut size={16} />
            退出登录
          </button>
        </div>
      </div>
    </>
  )
}
