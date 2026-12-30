import { searchTerms } from './library'
import { useState, useMemo, useEffect, useRef } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  Compass,
  ChevronLeft,
  ChevronRight,
  Globe2,
  Bookmark,
  Glasses,
  Search,
  ArrowDown,
  SlidersHorizontal,
  Plus,
  RefreshCw,
  Link2,
  ExternalLink,
  Library,
  FileText,
  Filter,
  X,
  RotateCw,
  LayoutList,
  PenLine,
} from 'lucide-react'
import { type Item, pretty, label, post } from './match'
import { Row, Modal, Link, Star, Pin, Symbol, type Actions } from './UI'
import { containsKey } from './utils'
import { safeUrl } from './validate'

type Props = {
  rows: Item[]
  a: Actions
  mode: string
  query: string
  addClip: (v: Item) => void
  removeClip: (id: string) => void
}
export function Hub({ rows, a, mode, query, addClip, removeClip }: Props) {
  const cases = mode === 'cases',
    saved = mode === 'saved'
  const specific = !!query && rows.some((v) => v.group === query)
  const [filter, select] = useState(specific ? query : ''),
    [q, search] = useState(specific ? '' : query),
    [page, set] = useState(0),
    [cat, choose] = useState(''),
    [importing, show] = useState(false),
    [live, setLive] = useState<Item[]>([]),
    [busy, wait] = useState('')
  const [kind, changeKind] = useState('')
  const kinds = useMemo(() => {
    const counts = new Map<string, number>()
    for (const r of rows) counts.set(r.kind, (counts.get(r.kind) || 0) + 1)
    return [...counts.entries()].sort((a, b) => b[1] - a[1])
  }, [rows])
  const data = useMemo(() => {
    const all = [...live, ...rows]
    return saved
      ? all.filter((r) => a.marked.includes(r.id))
      : cases
        ? rows.filter((r) => r.kind === 'case')
        : kind
          ? all.filter((v) => v.kind === kind)
          : all
  }, [rows, mode, a.marked, live, kind])
  const groups = useMemo(() => {
    const counts: Record<string, number> = {}
    data.forEach((d) => (counts[d.group] = (counts[d.group] || 0) + 1))
    return Object.entries(counts).sort((a, b) => b[1] - a[1])
  }, [data])
  const params = useMemo(() => {
    const matches = searchTerms(q)
    const found = data.filter(
      (v) => (!filter || v.group === filter) && matches(v),
    )
    const cnt: Record<string, number> = {}
    found.forEach((d) => (cnt[d.category] = (cnt[d.category] || 0) + 1))
    const items = cat ? found.filter((d) => d.category === cat) : found
    if (q && items.length)
      items.sort(
        (a, b) =>
          Number(b.name.toLowerCase().includes(q.trim().toLowerCase())) -
          Number(a.name.toLowerCase().includes(q.trim().toLowerCase())),
      )
    else if (!filter && !saved && !cat) {
      const lists = new Map<string, Item[]>()
      for (const v of items) {
        const group = v.group
        if (!lists.has(group)) lists.set(group, [])
        lists.get(group)!.push(v)
      }
      const order = [
        '深度拆解',
        '实操样本',
        '国内独立开发者',
        'YC 创业公司',
        '科技爱好者周刊',
        'YC 创业课',
        'Show HN',
        'Awesome Mac',
        'Open Source iOS Apps',
        '行业应用',
        '产品与运营手册',
        'Launch HN',
        '中文开源',
        'Ask HN',
        '开源工具',
      ]
      for (const key of lists.keys()) if (!order.includes(key)) order.push(key)
      const first = Array.from({ length: 40 }, (_, i) =>
        order.flatMap((k) => lists.get(k)?.slice(i, i + 1) || []),
      ).flat()
      const set = new Set(first.map((v) => v.id))
      return {
        items: [...first, ...items.filter((v) => !set.has(v.id))],
        cats: cnt,
      }
    }
    return { items, cats: cnt }
  }, [data, filter, q, cat, saved])
  const end = Math.max(0, Math.ceil(params.items.length / 15) - 1),
    current = Math.min(end, page)
  const showRows = params.items.slice(current * 15, current * 15 + 15)
  const change = (s: string) => {
    select(s)
    choose('')
    set(0)
  }
  const feed = async (channel: string, name: string) => {
    wait(name)
    try {
      const { items } = await post('feed', { channel })
      const found = items
        .filter((x: any) => safeUrl(x.url))
        .map((x: any, i: number) => ({
          id:
            'now-' +
            channel +
            '-' +
            encodeURIComponent(x.url)
              .slice(-34)
              .replace(/[^a-zA-Z0-9_-]/g, '_') +
            '-' +
            i,
          source: name,
          group: name,
          category: '近期动态',
          kind: 'show',
          name: x.title,
          desc: x.title,
          url: x.url,
          batch: x.date?.slice(0, 10),
          limit: '社区发布，仅索引标题和地址，请查看原帖。',
        }))
      if (!found.length) throw Error()
      setLive((all) => [...found, ...all.filter((x) => x.source !== name)])
      search('')
      changeKind('')
      change(name)
    } catch {
      a.notify('这个频道暂时无法读取。其他本机资料仍可用。')
    } finally {
      wait('')
    }
  }
  return (
    <div className="hub">
      <div className="heading">
        <div>
          <span className="eyebrow">
            {cases ? 'CASE LIBRARY' : saved ? 'BOOKMARKS' : 'SOURCE DIRECTORY'}
          </span>
          <h1>
            {cases ? '案例拆解' : saved ? '我的收藏' : '全球信源'}{' '}
            <em>{pretty(data.length)}</em>
          </h1>
          <p>
            {cases
              ? '按行业、来源和关键词浏览产品项目。点击标题看拆解与原文。'
              : saved
                ? '带上你挑选的参考，继续研究。'
                : '研究时自动检索整个目录。按出处和主题查阅原文，社区记录只收录题名，分类依据题名推断。'}
          </p>
        </div>
        {!cases && !saved && (
          <button className="primary" onClick={() => show(true)}>
            <Plus />
            收录资料
          </button>
        )}
      </div>
      {!cases && !saved && (
        <div className="feeds flex wrap">
          <strong>更新动态</strong>
          {[
            ['show', 'Show HN 最新'],
            ['create', 'V2EX 分享创造'],
            ['ruanyf', '周刊投稿区'],
          ].map(([k, x]) => (
            <button
              className="subtle"
              key={k}
              disabled={!!busy}
              onClick={() => feed(k, x)}
            >
              <RotateCw className={busy === x ? 'spin' : ''} />
              {x}
            </button>
          ))}
          <small>点击后联网</small>
        </div>
      )}
      {!cases && !saved && (
        <div className="sector-list kind-pills">
          <button
            aria-pressed={!kind}
            onClick={() => {
              changeKind('')
              change('')
            }}
          >
            全部类型
          </button>
          {kinds.map(([k, n]) => (
            <button
              key={k}
              aria-pressed={kind === k}
              onClick={() => {
                changeKind(k)
                change('')
              }}
            >
              {label[k] || '个人摘录'}　{pretty(n)}
            </button>
          ))}
        </div>
      )}
      <div className="filters flex">
        <label className="search-field">
          <Search />
          <input
            aria-label="搜索资料"
            value={q}
            placeholder="搜索项目、需求、行业或出处"
            onChange={(e) => {
              search(e.target.value)
              choose('')
              set(0)
            }}
          />
          {q && (
            <button
              className="icon"
              onClick={() => {
                search('')
                choose('')
                set(0)
              }}
            >
              <X />
            </button>
          )}
        </label>
        <select
          aria-label="选择行业"
          value={cat}
          onChange={(e) => {
            choose(e.target.value)
            set(0)
          }}
        >
          <option value="">全部行业与主题</option>
          {Object.entries(params.cats)
            .sort((a, b) => b[1] - a[1])
            .map(([k, n]) => (
              <option key={k} value={k}>
                {k} · {n}
              </option>
            ))}
        </select>
      </div>
      <div className="directory">
        <div className="group-list">
          <button aria-pressed={!filter} onClick={() => change('')}>
            全部来源 <small>{pretty(data.length)}</small>
          </button>
          {groups.map(([k, n]) => (
            <button
              key={k}
              aria-pressed={filter === k}
              onClick={() => change(k)}
            >
              {k}
              <small>{pretty(n)}</small>
            </button>
          ))}
        </div>
        <div className="results">
          <div className="flex spread">
            <strong>
              {filter || '全部来源'} · {pretty(params.items.length)} 条
            </strong>
            <Pager current={current} end={end} set={set} />
          </div>
          {showRows.map((v) => (
            <div className="row-outer" key={v.id}>
              <Row v={v} a={a} />
              {v.group === '我的资料' && (
                <button
                  className="subtle"
                  onClick={() => {
                    if (confirm('移除此条自存资料？')) {
                      removeClip(v.id)
                      change('')
                    }
                  }}
                >
                  移除资料
                </button>
              )}
            </div>
          ))}
          {!showRows.length && (
            <div className="void">
              <Search />
              <h3>{saved && !data.length ? '还没有收藏' : '没有匹配内容'}</h3>
              <button
                className="subtle"
                onClick={() => {
                  changeKind('')
                  change('')
                  search('')
                  if (saved) location.hash = 'cases'
                }}
              >
                {saved ? '浏览案例' : '清除筛选'}
                <ArrowRight />
              </button>
            </div>
          )}
          {end > 0 && (
            <div className="flex bottom-page">
              <Pager
                current={current}
                end={end}
                set={(n) => {
                  set(n)
                  scrollTo(0, 120)
                }}
              />
            </div>
          )}
        </div>
      </div>
      {importing && (
        <Modal title="收录一条信源" close={() => show(false)}>
          <form
            className="pad fields"
            onSubmit={(e) => {
              e.preventDefault()
              const f = new FormData(e.currentTarget)
              const [name, url, desc, tags] = [
                'name',
                'url',
                'desc',
                'tags',
              ].map((k) => String(f.get(k) || '').trim())
              if (
                !name ||
                !desc ||
                !safeUrl(url) ||
                containsKey(name + desc + tags)
              ) {
                a.notify('请填写无敏感信息的摘要及公开 HTTPS 原文链接。')
                return
              }
              if (rows.some((v) => v.url === url)) {
                a.notify('已收录这个网址')
                return
              }
              addClip({
                id: 'clip-' + crypto.randomUUID(),
                name,
                url,
                desc,
                tags,
                category: '个人摘录',
                source: new URL(url).hostname,
                group: '我的资料',
                kind: 'voice',
                limit: '个人记录，请回看原文核对。',
              })
              show(false)
              changeKind('')
              change('我的资料')
              search('')
            }}
          >
            <label>
              名称
              <input name="name" required maxLength={95} />
            </label>
            <label>
              原始链接
              <input name="url" type="url" placeholder="https://" required />
            </label>
            <label>
              关键摘录或个人观察
              <textarea name="desc" rows={5} required maxLength={600} />
            </label>
            <label>
              主题词
              <input name="tags" maxLength={120} />
            </label>
            <button className="primary">保存并参与检索</button>
          </form>
        </Modal>
      )}
    </div>
  )
}
function Pager({
  current,
  end,
  set,
}: {
  current: number
  end: number
  set: (n: number) => void
}) {
  return (
    <div className="pager flex">
      <button
        className="icon"
        disabled={!current}
        onClick={() => set(current - 1)}
      >
        <ChevronLeft />
      </button>
      <label>
        <input
          aria-label="跳到页码"
          key={current}
          defaultValue={current + 1}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              const n = Number(e.currentTarget.value)
              if (Number.isInteger(n) && n > 0 && n <= end + 1) set(n - 1)
            }
          }}
        />{' '}
        / {end + 1}
      </label>
      <button
        className="icon"
        disabled={current === end}
        onClick={() => set(current + 1)}
      >
        <ChevronRight />
      </button>
    </div>
  )
}
