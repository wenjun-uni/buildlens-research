import { useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  Check,
  ChevronDown,
  ExternalLink,
  LoaderCircle,
  Plus,
  RefreshCw,
  Search,
  X,
} from 'lucide-react'
import { type RefItem, reference, unsafeText } from './ideasModel'
import './channel.css'

const feeds = [
  {
    id: 'create',
    mark: 'V²',
    label: 'V2EX · 分享创造',
    caption: '开发者展示自己做出来的产品。',
    link: 'https://www.v2ex.com/go/create',
    path: /^https:\/\/www\.v2ex\.com\/t\/(\d+)(?:#reply\d+)?$/,
  },
  {
    id: 'ruanyf',
    mark: '周',
    label: '科技爱好者周刊投稿区',
    caption: 'GitHub 上的公开提议，尚未确认录用。',
    link: 'https://github.com/ruanyf/weekly/issues',
    path: /^https:\/\/github\.com\/ruanyf\/weekly\/issues\/(\d+)$/,
  },
  {
    id: 'show',
    mark: 'Y',
    label: 'Show HN',
    caption: '海外创客发布的原型和技术实验。',
    link: 'https://news.ycombinator.com/shownew',
    path: /^https:\/\/news\.ycombinator\.com\/item\?id=(\d+)$/,
  },
] as const

const groups = ['全部', '中文社区', '海外平台', '创客与机构']
const sites: [number, string, string, string][] = [
  [1, '小众软件', '看小工具怎样解决高频麻烦。', 'https://www.appinn.com/'],
  [1, '少数派', '找工作和生活里能省下一步的流程。', 'https://sspai.com/'],
  [
    1,
    '科技爱好者周刊',
    '查看正式发布的每一期内容。',
    'https://www.ruanyifeng.com/blog/weekly/index.html',
  ],
  [
    1,
    'HelloGitHub',
    '从中文介绍里找能动手试的开源项目。',
    'https://hellogithub.com/',
  ],
  [1, '人人都是产品经理', '读需求分析和产品复盘。', 'https://www.woshipm.com/'],
  [
    1,
    '开源中国',
    '按用途查找已有的软件和替代品。',
    'https://www.oschina.net/project',
  ],
  [
    2,
    'Startup School',
    '学习怎么访谈用户、验证早期想法。',
    'https://www.startupschool.org/',
  ],
  [
    2,
    'YC 创业公司目录',
    '按行业看创业公司在服务哪些客户。',
    'https://www.ycombinator.com/companies',
  ],
  [
    2,
    'Product Hunt',
    '比较新品发布时怎么介绍核心卖点。',
    'https://www.producthunt.com/',
  ],
  [
    2,
    'Indie Hackers',
    '看独立创客在做哪些小生意。',
    'https://www.indiehackers.com/products',
  ],
  [
    2,
    'GitHub Trending',
    '发现最近受关注的开源项目。',
    'https://github.com/trending',
  ],
  [
    2,
    'Hugging Face Spaces',
    '试玩不同的 AI 应用，记录使用障碍。',
    'https://huggingface.co/spaces',
  ],
  [3, 'Pieter Levels', '阅读一个人做产品的经历和取舍。', 'https://levels.io/'],
  [
    3,
    'Andrej Karpathy',
    '浏览个人主页、实践和学习资料。',
    'https://karpathy.ai/',
  ],
  [3, 'Marc Lou', '查看独立创客发布过的产品。', 'https://marclou.com/'],
  [3, 'YC 官方 · X', '@ycombinator', 'https://x.com/ycombinator'],
  [3, 'Pieter Levels · X', '@levelsio', 'https://x.com/levelsio'],
  [3, 'Andrej Karpathy · X', '@karpathy', 'https://x.com/karpathy'],
  [3, 'Marc Lou · X', '@marclou', 'https://x.com/marclou'],
]
type Props = {
  onPick: (ref: RefItem) => void
  onSave: (ref: RefItem) => void
  selected: RefItem[]
  saved: RefItem[]
}
type Feed = (typeof feeds)[number]
type Post = { ref: RefItem; date: string; title: string }
type Result = { rows: Post[]; error?: string }

const stamp = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})
const describe = '社区标题，未读正文'
function parsePosts(value: unknown, f: Feed) {
  const rows: Post[] = []
  if (
    !value ||
    typeof value !== 'object' ||
    !('items' in value) ||
    !Array.isArray(value.items)
  )
    throw Error()
  for (const item of value.items.slice(0, 20)) {
    if (
      !item ||
      typeof item.title !== 'string' ||
      typeof item.date !== 'string' ||
      typeof item.url !== 'string'
    )
      continue
    const hit = f.path.exec(item.url)
    const title = item.title
      .replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
    if (
      !hit ||
      !title ||
      title.length > 425 ||
      unsafeText(title) ||
      !Number.isFinite(Date.parse(item.date))
    )
      continue
    const id = 'community-' + f.id + '-' + hit[1]
    if (rows.some((r) => r.ref.id === id)) continue
    const date = stamp.format(new Date(item.date))
    const ref = reference.safeParse({
      id,
      name:
        title.length > 100
          ? Array.from(title).slice(0, 48).join('') + '…'
          : title,
      url: item.url.split('#')[0],
      source: f.label,
      kind: '社区标题',
      fact:
        describe +
        '。' +
        date +
        '（北京时间）发布的标题为「' +
        title +
        '」。' +
        (f.id === 'ruanyf' ? '投稿不代表周刊已录用。' : ''),
      pattern:
        '先核对原帖和评论，确认谁遇到什么麻烦。仅凭帖子标题无法证明真实需求、销量或收入。',
    })
    if (ref.success) rows.push({ ref: ref.data, date, title })
  }
  return rows
}

export function Channel({ onPick, onSave, selected, saved }: Props) {
  const [feed, showFeed] = useState<Feed>()
  const [results, store] = useState<Record<string, Result>>({})
  const [loading, spin] = useState(false)
  const [limit, setLimit] = useState(5)
  const [query, filter] = useState('')
  const [group, setGroup] = useState(0)
  const pending = useRef<AbortController | null>(null)
  useEffect(
    () => () => {
      pending.current?.abort()
      pending.current = null
    },
    [],
  )
  function dismiss() {
    pending.current?.abort()
    pending.current = null
    showFeed(undefined)
    spin(false)
  }
  async function load(f: Feed) {
    pending.current?.abort()
    const req = new AbortController()
    pending.current = req
    const timeout = window.setTimeout(() => req.abort(), 12500)
    showFeed(f)
    spin(true)
    filter('')
    setLimit(5)
    try {
      const response = await fetch('/api/feeds/' + f.id, {
        method: 'GET',
        redirect: 'error',
        credentials: 'same-origin',
        cache: 'no-store',
        signal: req.signal,
      })
      if (!response.ok) throw Error()
      const rows = parsePosts(await response.json(), f)
      if (!rows.length) throw Error()
      if (pending.current === req)
        store((old) => ({ ...old, [f.id]: { rows } }))
    } catch {
      if (pending.current === req)
        store((old) => ({
          ...old,
          [f.id]: {
            rows: old[f.id]?.rows ?? [],
            error: '暂时读不到这个频道。可以重试，或直接打开原站。',
          },
        }))
    } finally {
      clearTimeout(timeout)
      if (pending.current === req) {
        spin(false)
        pending.current = null
      }
    }
  }
  const result = feed ? results[feed.id] : undefined
  const visible = (result?.rows ?? []).filter((row) =>
    row.title.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()),
  )
  const directory = sites.filter((s) => !group || s[0] === group)
  return (
    <div className="feed-hub">
      <section aria-label="创客动态">
        <div className="fh-heading">
          <h2>浏览社区新帖</h2>
          <p>点击频道后联网读取，最多 20 个标题。5 分钟内可能显示缓存结果。</p>
        </div>
        <div className="fh-feeds">
          {feeds.map((f) => (
            <button
              key={f.id}
              className={'fh-source fh-' + f.id}
              aria-expanded={feed === f}
              aria-controls={feed === f ? 'fh-posts' : undefined}
              disabled={feed === f && loading}
              onClick={() => void load(f)}
            >
              <span className="fh-source-top">
                <span className="fh-logo" aria-hidden="true">
                  {f.mark}
                </span>
                <strong>{f.label}</strong>
              </span>
              <span className="fh-desc">{f.caption}</span>
              <span className="fh-action">
                {feed === f && loading ? (
                  <>
                    <LoaderCircle className="fh-busy" size={15} />
                    读取中
                  </>
                ) : feed === f ? (
                  <>
                    <RefreshCw size={14} />
                    刷新标题
                  </>
                ) : (
                  <>
                    读取标题 <ArrowRight size={15} />
                  </>
                )}
              </span>
            </button>
          ))}
        </div>
        {feed && (
          <section
            id="fh-posts"
            className="fh-posts"
            aria-label={feed.label + '标题'}
            aria-busy={loading}
          >
            <div className="fh-row fh-between">
              <h3>{feed.label}</h3>
              <div className="fh-row">
                <a
                  className="fh-direct"
                  href={feed.link}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  打开原站 <ExternalLink size={14} />
                </a>
                <button
                  aria-label="收起动态"
                  className="fh-icon"
                  onClick={dismiss}
                >
                  <X size={18} />
                </button>
              </div>
            </div>
            <div className="fh-row fh-between fh-info">
              <p>
                {describe}。
                {feed.id === 'ruanyf' ? '投稿不代表周刊已录用。' : ''}
                时间按北京时间显示。
              </p>
              {!!result?.rows.length && (
                <div className="fh-filter">
                  <Search size={15} />
                  <input
                    aria-label="筛选社区标题"
                    type="search"
                    placeholder="筛选本次标题"
                    value={query}
                    onChange={(e) => {
                      filter(e.target.value)
                      setLimit(5)
                    }}
                  />
                </div>
              )}
            </div>
            <div role="status" className="fh-status">
              {loading
                ? '正在读取最新标题…'
                : result?.error
                  ? result.error +
                    (result.rows.length ? ' 下方保留上次读取的标题。' : '')
                  : result && !visible.length
                    ? '没有匹配的标题。'
                    : ''}
            </div>
            {result?.error && !loading && (
              <button onClick={() => void load(feed)}>重新读取</button>
            )}
            {visible.slice(0, limit).map(({ ref, date, title }) => {
              const picked = selected.some((i) => i.url === ref.url)
              const pinned = saved.some((i) => i.url === ref.url)
              return (
                <div key={ref.id} className="fh-post">
                  <div className="fh-text">
                    <a href={ref.url} target="_blank" rel="noopener noreferrer">
                      {title} <ArrowUpRight size={15} />
                    </a>
                    <small>{date}</small>
                  </div>
                  <div className="fh-row fh-actions">
                    <button
                      aria-label={(pinned ? '取消收藏 ' : '收藏 ') + ref.name}
                      title={pinned ? '取消收藏' : '收藏'}
                      aria-pressed={pinned}
                      className="fh-icon"
                      onClick={() => onSave(ref)}
                    >
                      <Bookmark
                        size={17}
                        fill={pinned ? 'currentColor' : 'none'}
                      />
                    </button>
                    <button
                      aria-label={
                        (picked ? '移出参考 ' : '用作参考 ') + ref.name
                      }
                      aria-pressed={picked}
                      onClick={() => onPick(ref)}
                    >
                      {picked ? <Check size={15} /> : <Plus size={15} />}
                      {picked ? '已选参考' : '用作参考'}
                    </button>
                  </div>
                </div>
              )
            })}
            {visible.length > limit && (
              <button
                className="fh-more"
                onClick={() => setLimit((n) => n + 5)}
              >
                再看 {Math.min(visible.length - limit, 5)} 条{' '}
                <ChevronDown size={16} />
              </button>
            )}
          </section>
        )}
      </section>
      <section className="fh-places" aria-label="创客发现入口">
        <div className="fh-heading">
          <h2>
            创客发现入口 <span>{directory.length}</span>
          </h2>
          <p>
            点击链接在新标签页打开。部分海外站点和 X
            可能需要登录，或在当前网络下无法访问。
          </p>
        </div>
        <div className="fh-groups" role="group" aria-label="发现入口分类">
          {groups.map((text, i) => (
            <button
              key={text}
              aria-pressed={i === group}
              onClick={() => setGroup(i)}
            >
              {text}
            </button>
          ))}
        </div>
        <div className="fh-grid">
          {directory.map(([type, name, hint, href]) => (
            <a
              className={'fh-place fh-kind-' + type}
              key={href}
              href={href}
              target="_blank"
              rel="noopener noreferrer"
            >
              <span className="fh-place-label">
                {name}
                <ArrowUpRight size={17} />
              </span>
              <small>{hint}</small>
            </a>
          ))}
        </div>
      </section>
    </div>
  )
}
