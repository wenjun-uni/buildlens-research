import { useState, useRef } from 'react'
import { Globe, Loader2, Plus } from 'lucide-react'
import type { Study } from './plan'
import { post, type Item, type Ref } from './match'
import { Link, Modal } from './UI'
export function SourceSearch({
  s,
  patch,
  add,
}: {
  s: Study
  patch: (v: Partial<Study>) => void
  add: (r: Ref[]) => void
}) {
  const [open, show] = useState(false),
    [busy, wait] = useState(false),
    [consent, agree] = useState(false),
    [message, warn] = useState('')
  const locked = useRef(false)
  const close = () => {
    if (!locked.current) {
      agree(false)
      show(false)
      warn('')
    }
  }
  const found = s.searchResults || []
  return (
    <div className="source-search">
      <div className="flex spread wrap">
        <b>补查行业原文</b>
        <button className="secondary" onClick={() => show(true)}>
          <Globe size={16} />
          千问联网查证
        </button>
      </div>
      <p className="muted small">
        适合没有直接资料或只找到相邻做法时。单独确认后才会调用百炼，可能产生模型和搜索费用。查证和生成方案分别计费。
      </p>
      {found.length > 0 && (
        <p className="small">
          上次查证的 {found.length}{' '}
          个候选。提要由千问转述，请点开原页核对后再采用。
        </p>
      )}
      {found.map((v) => {
        const chosen = s.refs.some((r) => r.url === v.url || r.id === v.id)
        return (
          <div key={v.id} className="web-entry">
            <div>
              <Link url={v.url}>{v.name}</Link>
              <small>{v.desc}</small>
              <small>{v.limit}</small>
            </div>
            <button
              className="subtle"
              disabled={chosen}
              onClick={() =>
                add([
                  ...s.refs,
                  {
                    ...v,
                    grade: 'manual',
                    why: '千问联网查证候选 · 自选，提要由模型转述，请以原文为准',
                  },
                ])
              }
            >
              {!chosen && <Plus />}
              {chosen ? '已采用' : '采用'}
            </button>
          </div>
        )
      })}
      {open && (
        <Modal title="联网查证 · 单次授权" close={close}>
          <form
            autoComplete="off"
            className="pad fields"
            onSubmit={async (e) => {
              e.preventDefault()
              if (locked.current || !consent) return
              const f = e.currentTarget
              const key = f.elements.namedItem('key') as HTMLInputElement,
                secret = key.value.trim()
              key.value = ''
              const workspace = (
                f.elements.namedItem('space') as HTMLInputElement
              ).value.trim()
              locked.current = true
              wait(true)
              warn('')
              try {
                const r = await post('source-search', {
                  confirmedSearch: true,
                  requestId: crypto.randomUUID(),
                  pain: s.input.pain,
                  who: s.input.who,
                  key: secret,
                  ...(workspace ? { workspace } : {}),
                })
                const results: Item[] = r.entries || []
                if (!results.length) {
                  warn('这次没有可核对的链接，不会自动重试。')
                  return
                }
                patch({ searchResults: results })
                show(false)
              } catch (error) {
                warn((error as Error).message)
              } finally {
                locked.current = false
                wait(false)
                agree(false)
              }
            }}
          >
            <strong>将发送到阿里云百炼的问题</strong>
            <p>
              {s.input.pain}
              {s.input.who ? ' · ' + s.input.who : ''}
            </p>
            <p>
              千问 Plus
              将基于问题联网检索。仅保留搜索响应中有对应引用的链接，结果由你逐条选用。原有参考保留，新候选会替换上一次候选。
            </p>
            <label>
              百炼 API Key · 仅本次使用
              <input
                required
                type="password"
                autoComplete="new-password"
                name="key"
                placeholder="请勿把密钥发到聊天中"
              />
            </label>
            <label>
              北京业务空间 ID（选填）
              <input name="space" placeholder="仅填写 ID" />
            </label>
            <label className="flex">
              <input
                type="checkbox"
                checked={consent}
                disabled={busy}
                onChange={(e) => agree(e.target.checked)}
              />
              我已移除隐私，同意这一次联网查询及可能产生的模型和搜索费用。
            </label>
            {message && (
              <p className="warning" role="alert">
                {message}
              </p>
            )}
            <button className="primary" disabled={busy || !consent}>
              {busy ? (
                <>
                  <Loader2 className="spin" />
                  查证中，请勿重复提交
                </>
              ) : (
                '确认查证一次'
              )}
            </button>
          </form>
        </Modal>
      )}
    </div>
  )
}
