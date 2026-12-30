import { guest } from './guest'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  ArrowUpRight,
  ArrowRight,
  Bookmark,
  Download,
  Copy,
  Check,
  FileDown,
  ExternalLink,
  X,
  Plus,
  Mic,
  BookOpen,
} from 'lucide-react'
import { type Item, label } from './match'
import { breakdown } from './brief'
import { exportDoc, type ExportDoc } from './exports'
import raw from '../data/cases.json'
import labels from '../data/labels.zh-CN.json'
export const date = (s: string) =>
  new Date(s).toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' })
export type Notice = (s: string) => void
export type Actions = {
  open: (v: Item) => void
  save: (v: Item) => void
  marked: string[]
  pin: (v: Item) => void
  shelf: Item[]
  notify: Notice
  study?: (v: Item) => void
}
export function Modal({
  title,
  close,
  children,
  wide = false,
}: {
  title: string
  close: () => void
  children: ReactNode
  wide?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      ref={ref}
      className={'sheet' + (wide ? ' sheet-wide' : '')}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div>
        <header className="flex spread">
          <b>{title}</b>
          <button className="icon" aria-label="关闭" onClick={close}>
            <X />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  )
}
export const Link = ({
  url,
  children,
}: {
  url: string
  children?: ReactNode
}) => (
  <a className="quietlink" href={url} target="_blank" rel="noreferrer noopener">
    {children || '查看原文'} <ArrowUpRight size={15} />
  </a>
)
export function CopyButton({
  text,
  children,
}: {
  text: string
  children?: ReactNode
}) {
  const [ok, set] = useState(false),
    [fallback, show] = useState(false)
  return (
    <>
      <button
        className="subtle"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(text)
            set(true)
            setTimeout(() => set(false), 1600)
          } catch {
            show(true)
          }
        }}
      >
        {ok ? <Check /> : <Copy />}
        {ok ? '已复制' : children || '复制'}
      </button>
      {fallback && (
        <Modal title="选中文本后复制" close={() => show(false)}>
          <div className="pad">
            <textarea
              rows={8}
              readOnly
              onFocus={(e) => e.target.select()}
              value={text}
            />
          </div>
        </Modal>
      )}
    </>
  )
}
export function Exporter({ doc, notify }: { doc: ExportDoc; notify: Notice }) {
  const [show, toggle] = useState(false),
    [busy, set] = useState('')
  const formats = [
    ['pdf', 'PDF', '阅读与打印'],
    ['docx', 'Word', '修改方案'],
    ['xlsx', 'Excel', '表格与清单'],
    ['md', 'Markdown', '笔记与知识库'],
    ['html', '网页', '离线阅读'],
    ['txt', '纯文本', '复制到聊天'],
    ['csv', 'CSV', '导入表格'],
    ['json', 'JSON', '结构化数据'],
  ]
  return (
    <>
      <button className="primary" onClick={() => toggle(true)}>
        <Download />
        导出报告
      </button>
      {show && (
        <Modal title="导出报告" close={() => toggle(false)}>
          <div className="pad">
            <h2>{doc.title}</h2>
            <p className="muted">
              包含 {doc.sections.length} 节内容和 {doc.sources.length}{' '}
              条原始链接。导出前请检查私人信息。
              {guest &&
                '生成 PDF 会把报告内容发到站主电脑，其他格式由你的浏览器生成。'}
            </p>
            <div className="formats">
              {formats.map(([key, name, note]) => (
                <button
                  key={key}
                  disabled={!!busy}
                  onClick={async () => {
                    set(key)
                    try {
                      await exportDoc(doc, key)
                      notify('已生成 ' + name + ' 文件')
                      toggle(false)
                    } catch {
                      notify(
                        guest
                          ? '导出未完成，请稍后再试或改用 HTML。'
                          : '导出未完成，请确认本机服务与 Chrome 可用。',
                      )
                    } finally {
                      set('')
                    }
                  }}
                >
                  <FileDown />
                  <span>
                    {busy === key ? '正在生成…' : name}
                    <small>{note}</small>
                  </span>
                </button>
              ))}
            </div>
          </div>
        </Modal>
      )}
    </>
  )
}
export function Star({ v, a }: { v: Item; a: Actions }) {
  const on = a.marked.includes(v.id)
  return (
    <button
      className={'icon ' + (on ? 'on' : '')}
      aria-label={(on ? '取消收藏' : '收藏') + v.name}
      aria-pressed={on}
      onClick={() => a.save(v)}
    >
      <Bookmark fill={on ? 'currentColor' : 'none'} />
    </button>
  )
}
export function Pin({ v, a }: { v: Item; a: Actions }) {
  const on = a.shelf.some((x) => x.id === v.id)
  return (
    <button
      className={'subtle ' + (on ? 'on' : '')}
      aria-pressed={on}
      onClick={() => a.pin(v)}
    >
      {on ? <Check /> : <Plus />}
      {on ? '已选参考' : '加入参考'}
    </button>
  )
}
export function Detail({
  v,
  a,
  close,
}: {
  v: Item
  a: Actions
  close: () => void
}) {
  const deep = raw.find((c) => 'seed-' + c.slug === v.id)
  const titleOnly = v.name === v.desc && ['voice', 'show'].includes(v.kind)
  const b = breakdown(v)
  const [tab, set] = useState(0)
  const fields = [
    ['目标用户', b.user],
    ['要完成的事', b.job],
    ['可迁移的做法', b.pattern],
    ['低成本原型', b.test],
    ['收费假设', b.price],
    ['还缺的证据', b.limit],
  ]
  const facts = [
    ['来源简介', v.desc],
    [
      '刊载信息',
      [v.source, v.region, v.batch, v.status].filter(Boolean).join(' · '),
    ],
  ]
  const sections = deep
    ? Object.entries(deep.sections).map(([k, x]) => ({
        title: labels.sections[k as keyof typeof labels.sections],
        lines: [x.text],
        refs: x.refs.map(
          (ref) => deep.sources.findIndex((s) => s.id === ref) + 1,
        ),
      }))
    : []
  const doc: ExportDoc = {
    title: v.name,
    subtitle: v.category + ' · ' + v.group,
    created: new Date().toLocaleDateString('zh-CN'),
    sources: deep
      ? deep.sources.map((s) => ({
          name: s.name,
          url: s.url,
          source: deep.by,
          desc: s.at,
        }))
      : [
          { name: v.name, url: v.url, source: v.source, desc: v.desc },
          ...(v.proof
            ? [
                {
                  name: '收录出处',
                  url: v.proof,
                  source: v.source,
                  desc: v.batch || '项目目录',
                },
              ]
            : []),
        ],
    sections: [
      ...facts.map(([title, line]) => ({ title, lines: [line], refs: [1] })),
      ...sections,
      ...(titleOnly ? [] : fields).map(([title, line]) => ({
        title: '推演 · ' + title,
        lines: [line],
      })),
      ...(titleOnly
        ? [
            {
              title: '收录边界',
              lines: [v.limit || '仅索引原帖标题，请查看原始讨论。'],
            },
          ]
        : [{ title: '可向用户追问', lines: b.questions }]),
    ],
  }
  return (
    <Modal
      title={v.kind === 'case' ? '案例拆解' : '查阅信源'}
      close={close}
      wide
    >
      <div className="pad detail">
        <div className="eyebrow">
          {v.group}　/　{v.category}
        </div>
        <h1>{v.name}</h1>
        <p>
          {titleOnly
            ? v.limit || '仅收录标题，请打开原帖了解完整背景。'
            : v.desc}
        </p>
        <div className="flex wrap">
          <Link url={v.url}>原始来源</Link>
          {v.site && <Link url={v.site}>产品官网</Link>}
          {v.proof && <Link url={v.proof}>收录出处</Link>}
          <span className="muted small">
            {[v.source, v.batch, v.region, v.status]
              .filter(Boolean)
              .join(' · ')}
          </span>
        </div>
        {titleOnly ? (
          <section className="thread-brief">
            <h2>
              {v.kind === 'voice'
                ? '读这条提问时，值得留意什么'
                : '这个项目解决了哪一步？'}
            </h2>
            <p>
              {v.kind === 'voice'
                ? '原帖里有哪些人也遇到了同样的麻烦？他们现在怎么应付，愿意花时间或钱换掉哪部分？'
                : '作者发布的是产品介绍。评论里提到的替代品、没解决的细节和实际用法，更能说明什么值得继续研究。'}
            </p>
            <p className="muted">
              主题由标题推断。未核实评论、收入和实际用户数。
            </p>
            {a.study && (
              <button className="primary" onClick={() => a.study?.(v)}>
                带入研究 <ArrowRight />
              </button>
            )}
          </section>
        ) : (
          <>
            <div className="tabs">
              {[deep ? '12 个维度' : '产品思路', '访谈问题', '资料边界'].map(
                (x, i) => (
                  <button
                    key={x}
                    aria-pressed={tab === i}
                    onClick={() => set(i)}
                  >
                    {x}
                  </button>
                ),
              )}
            </div>
            {tab === 0 && (
              <>
                {deep ? (
                  <>
                    <div className="insight">
                      <b>{deep.question}</b>
                      <p>{deep.verdict.text}</p>
                    </div>
                    {sections.map((x) => (
                      <div className="fact" key={x.title}>
                        <strong>{x.title}</strong>
                        <div>
                          {x.lines[0]}
                          <div>
                            {x.refs.map((i) => (
                              <Link key={i} url={deep.sources[i - 1].url}>
                                [{i}] {deep.sources[i - 1].name}{' '}
                              </Link>
                            ))}
                          </div>
                        </div>
                      </div>
                    ))}
                  </>
                ) : (
                  <>
                    <div className="muted small">
                      以下为基于简介与行业的试做假设。项目方披露的资料见上方原文。
                    </div>
                    {fields.map(([k, val]) => (
                      <div className="fact" key={k}>
                        <strong>{k}</strong>
                        <div>{val}</div>
                      </div>
                    ))}
                  </>
                )}
              </>
            )}
            {tab === 1 && (
              <>
                <h3>请对方讲一次真实经历</h3>
                {b.questions.map((q, i) => (
                  <p key={i}>
                    {i + 1}. {q}
                  </p>
                ))}
                <CopyButton text={b.questions.join('\n')}>复制问题</CopyButton>
              </>
            )}
            {tab === 2 && (
              <>
                <p>{v.limit || b.limit}</p>
                {v.model && <p>{v.model}</p>}
                <p>
                  收录时间、地区和状态来自资料快照。使用前请查看原页，核实服务和定价是否仍有效。
                </p>
              </>
            )}
          </>
        )}
      </div>
      <div className="foot flex spread">
        <div className="flex">
          <Star a={a} v={v} />
          <Pin a={a} v={v} />
        </div>
        <Exporter doc={doc} notify={a.notify} />
      </div>
    </Modal>
  )
}
export function Symbol({ v }: { v: Item }) {
  let n = 0
  for (const c of v.name) n = (n + c.charCodeAt(0)) % 6
  return (
    <span className={'symbol c' + n}>
      {v.source === 'YC'
        ? 'Y'
        : v.name
            .replace(/[^a-zA-Z\u4e00-\u9fa5\d]/g, '')
            .slice(0, 1)
            .toUpperCase() || 'B'}
    </span>
  )
}
export function Row({ v, a, hint }: { v: Item; a: Actions; hint?: string }) {
  return (
    <div className="data-row">
      <Symbol v={v} />
      <button className="row-main" onClick={() => a.open(v)}>
        <strong>{v.name}</strong>
        <small>{v.name === v.desc ? v.limit : v.desc}</small>
      </button>
      <div className="source-label">
        <span>{v.group}</span>
        <small>{hint || v.category}</small>
      </div>
      <Star a={a} v={v} />
      <Link url={v.url}>原文</Link>
      <button
        className="icon"
        aria-label={'拆解 ' + v.name}
        onClick={() => a.open(v)}
      >
        <ArrowRight />
      </button>
    </div>
  )
}
