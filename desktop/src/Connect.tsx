import { useState } from 'react'
import { ArrowRight, KeyRound, Globe2, ShieldCheck, Unplug } from 'lucide-react'
import { Modal, Link } from './UI'
export type Auth = { key: string; workspace?: string }
export function Connect({
  connected,
  start,
  close,
  apply,
  clear,
}: {
  connected: boolean
  start: boolean
  close: () => void
  apply: (value: Auth) => void
  clear: () => void
}) {
  const [error, warn] = useState('')
  return (
    <Modal title="千问联网研究" close={close}>
      <form
        className="pad fields live-form"
        autoComplete="off"
        onSubmit={(e) => {
          e.preventDefault()
          const form = e.currentTarget,
            info = new FormData(form)
          const key = String(info.get('bailian') || '').trim(),
            workspace = String(info.get('space') || '').trim()
          if (
            !/^sk-[a-zA-Z0-9._-]{15,490}$/.test(key) ||
            (workspace && !/^(?!sk-)[a-z0-9][a-z0-9-]{0,62}$/.test(workspace))
          ) {
            warn('请使用完整的北京地域密钥，业务空间只填 ID。')
            return
          }
          form.reset()
          apply({ key, workspace: workspace || undefined })
        }}
      >
        <div>
          <div className="flex">
            <Globe2 />
            <h2>{connected ? '管理本机连接' : '连接阿里云百炼'}</h2>
          </div>
          <p>
            联网研究会将问题和目标人群交给千问 Plus
            搜索，再用原文片段、补充条件、手选资料及最多两条自动匹配的公开简介交叉分析。请先去掉个人信息。
          </p>
        </div>
        <div className="charge">
          <b>每次研究按百炼用量计费</b>
          <p>
            一次检索词提取、中英文各一次联网搜索，至多一次方案分析。资料不足时会停止，不自动重试。开启好友分享后，持有链接的人也能使用你的百炼余额，每个浏览器最多
            10 次，全站累计 100 次。停止本机服务或断开时清除密钥。
          </p>
        </div>
        {connected ? (
          <button type="button" className="secondary" onClick={clear}>
            <Unplug />
            断开并清除密钥
          </button>
        ) : (
          <>
            <label>
              <span className="flex spread">
                <b>API Key</b>
                <Link url="https://bailian.console.aliyun.com/cn-beijing/model/settings/api-key">
                  北京地域密钥管理
                </Link>
              </span>
              <input
                type="password"
                aria-label="百炼 API Key"
                autoComplete="off"
                autoFocus
                required
                name="bailian"
                placeholder="sk-…"
                maxLength={493}
              />
            </label>
            <details>
              <summary>指定业务空间（可选）</summary>
              <input name="space" placeholder="业务空间 ID，默认留空" />
            </details>
            {error && <p role="alert">{error}</p>}
            <button className="primary">
              <KeyRound />
              {start ? '连接并开始计费研究' : '连接到本机工作区'}
              <ArrowRight />
            </button>
          </>
        )}
        <small className="flex">
          <ShieldCheck size={16} />
          密钥仅在本机服务内存中临时使用，不写入报告或备份。
        </small>
      </form>
    </Modal>
  )
}
