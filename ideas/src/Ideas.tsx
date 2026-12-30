import { useEffect, useRef, useState, useMemo, useDeferredValue } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  Check,
  ChevronRight,
  Database,
  NotebookPen,
  Layers,
  Globe2,
  LibraryBig,
  Plus,
  Link2,
  Search,
  Radio,
  ScanSearch,
  X,
  Lightbulb,
  BookOpen,
  Code2,
  Trash2,
  PenLine,
  Orbit,
  FileText,
  Mic,
  ArrowLeft,
  ChevronDown,
  FolderOpen,
  Send,
} from 'lucide-react'
import {
  starters,
  score,
  indexRows,
  mix,
  justRef,
  lanes,
  draftInput,
  manual,
  type Entry,
} from './radar'
import {
  unsafeText,
  type StudioProps,
  type RefItem,
  type Problem,
  type Inputs,
  type Book,
  reference,
} from './ideasModel'
import { now, uid, dateLabel } from './utils'
import { preview } from './Workspace'
import { Desk } from './Desk'
import { Analysis } from './Analysis'
import { Voice } from './Voice'
import { Channel } from './Channel'
import './ideas.css'
const tabs = [
  '全部',
  'YC 项目',
  '开源工具',
  '创业课程与分享',
  '创客动态',
  '已收藏',
]

const batch = 24
type Props = StudioProps & {
  lead: string
  path: string
  jump?: string
  online: boolean
  settings: () => void
}
const kinds = ['精选', '创客课程', '项目索引', '开源项目']
const number = (n: number) => n.toLocaleString('en-US')
function dataTitle(r: RefItem) {
  return r.kind === '项目索引'
    ? 'YC 项目'
    : r.kind === '开源项目'
      ? '开源工具'
      : r.kind
}
function existing(a: RefItem[], r: RefItem) {
  return a.some((e) => e.url === r.url)
}
const linkMeta = (r: RefItem) => (
  <a className="rd-link" href={r.url} target="_blank" rel="noreferrer">
    {r.source} <ArrowUpRight size={14} />
  </a>
)
export function Ideas(props: Props) {
  const { db, go, update, notify, path, jump } = props
  const [catalog, setCatalog] = useState<Entry[]>(starters),
    [issue, warn] = useState(''),
    [loaded, ready] = useState(false)
  const [first] = useState(() => preview && location.hash === '#first-client')
  const [text, change] = useState<Inputs>(
      first
        ? {
            ...draftInput,
            pain: '我想用 AI 做副业，但看了很多案例还是不知道从哪里找到第一位付费客户。',
          }
        : draftInput,
    ),
    [picked, choose] = useState<RefItem[]>([])
  const [lane, filter] = useState(''),
    [region, area] = useState(''),
    [query, find] = useState(''),
    [tab, set] = useState(0),
    [count, limit] = useState(batch)
  const [selected, detail] = useState<Entry>(),
    [past, restore] = useState<Book>(),
    [editing, edit] = useState('')
  const [problem, draft] = useState<Inputs>(draftInput)
  const sourceDialog = useRef<HTMLDialogElement>(null),
    noteDialog = useRef<HTMLDialogElement>(null),
    clipDialog = useRef<HTMLDialogElement>(null)
  const [clipErr, error] = useState('')
  const [reload, retry] = useState(0)
  const lastAuto = useRef('')
  const initial = useRef(first)
  useEffect(() => {
    if (first && loaded) {
      initial.current = false
      if (location.hash === '#first-client')
        history.replaceState(history.state, '', location.pathname)
    }
  }, [loaded, first])
  function takePlan(b: Book) {
    if (unsafeText(JSON.stringify(b))) {
      notify('内容含疑似敏感信息，未保存。')
      return
    }
    update((d) => {
      d.books = [b, ...(d.books || []).filter((row) => row.id !== b.id)]
    })
    restore(b)
    go('/plan', 'from-radar')
    notify('已保存到方案工坊')
  }
  function changePain(pain: string) {
    if (lastAuto.current && pain !== lastAuto.current) {
      choose([])
      lastAuto.current = ''
      change({ pain, who: '', resources: '' })
    } else change({ ...text, pain })
  }
  const active = ['/ideas', '/sources', '/pains', '/plan'].includes(path)
  const started = active || loaded
  useEffect(() => {
    if (!started) return
    let live = true
    const loaders: [string, RefItem['kind']][] = [
      ['lessons', '创客课程'],
      ['tools', '开源项目'],
    ]
    if (preview) loaders.push(['yc', '项目索引'])
    Promise.allSettled(
      loaders.map(async ([key, kind]) => {
        const res = await fetch('/catalog/' + key + '.json')
        if (!res.ok) throw Error(key)
        return indexRows(await res.json(), kind)
      }),
    ).then((list) => {
      if (!live) return
      const byUrl = new Map<string, Entry>()
      const parts = list.map((r) => (r.status === 'fulfilled' ? r.value : []))
      const site = (r: Entry) => r.url.replace(/\/$/, '').toLowerCase()
      const seen = new Set<string>()
      for (const e of [starters, ...parts].flat()) {
        if (!byUrl.has(site(e)) && !seen.has(e.id)) {
          byUrl.set(site(e), e)
          seen.add(e.id)
        }
      }
      setCatalog([...byUrl.values()])
      ready(true)
      warn(
        list.some((r) => r.status === 'rejected')
          ? '部分目录未载入，点击重试'
          : '',
      )
    })
    return () => {
      live = false
    }
  }, [started, reload])
  useEffect(() => {
    if (path === '/sources' && jump !== undefined) {
      set(Number(jump) || 0)
      find(jump === 'filter' ? props.lead : '')
      limit(batch)
    }
  }, [path, jump, props.lead])
  useEffect(() => {
    if (path === '/plan' && !jump) restore(undefined)
  }, [path, jump])
  const deferred = useDeferredValue(query)
  const clips = db.clips || [],
    saved = clips.map((c) => c.ref)
  const counted = useMemo(
    () => kinds.map((k) => catalog.filter((d) => d.kind === k).length),
    [catalog],
  )
  const visible = useMemo(() => {
    if (path !== '/sources' || tab === 4) return []
    const base =
      tab === 5
        ? (db.clips || []).map(
            (c) =>
              catalog.find((r) => r.url === c.ref.url) || {
                ...c.ref,
                tags: '',
                lane: '',
                region: '',
              },
          )
        : tab === 0
          ? catalog
          : catalog.filter((d) => d.kind === kinds[[0, 2, 3, 1][tab]])
    return score(base, deferred).map((m) => m.e)
  }, [path, tab, catalog, db.clips, deferred])
  if (!active) return null
  const pick = (r: RefItem) => {
    lastAuto.current = ''
    if (existing(picked, r)) {
      choose(picked.filter((e) => e.url !== r.url))
      return
    }
    if (picked.length >= 3) {
      notify('一次可以精读 3 条，先移除一条再换。')
      return
    }
    choose([...picked, justRef(r)])
  }
  function save(r: RefItem) {
    const ref = justRef(r)
    if (!reference.safeParse(ref).success || unsafeText(JSON.stringify(ref))) {
      notify('来源包含无效地址或疑似密钥，未收藏。')
      return
    }
    const existed = existing(saved, r)
    update((d) => {
      d.clips = existed
        ? d.clips?.filter((c) => c.ref.url !== r.url)
        : [{ ref, id: uid(), created: now() }, ...(d.clips || [])]
    })
    notify(existed ? '已移出收藏' : '已存入全球信源的收藏夹')
  }
  function start(v: Inputs, refs: RefItem[] = picked, auto = true) {
    if (unsafeText(JSON.stringify(v))) {
      notify('请移除密钥和登录信息。')
      return
    }
    const found = auto ? mix(catalog, v.pain + ' ' + v.who, refs) : refs
    lastAuto.current = auto ? v.pain : ''
    change(v)
    choose(found)
    restore(undefined)
    go('/plan')
    if (auto && !found.length)
      notify('没有足够相关的资料，请补充具体行业，或主动选择参考。')
  }
  function example(e: Entry) {
    const d = e.detail!
    sourceDialog.current?.close()
    start({ pain: d.pain, who: d.who, resources: '' }, [justRef(e)])
  }
  function addProblem(r?: Problem) {
    edit(r?.id || '')
    draft(r ? { pain: r.pain, who: r.who, resources: r.resources } : text)
    noteDialog.current?.showModal()
  }
  function onNote() {
    if (!problem.pain.trim() || unsafeText(JSON.stringify(problem))) return
    const row = {
      ...problem,
      id: editing || uid(),
      created: now(),
      pain: problem.pain.trim(),
    }
    update((d) => {
      d.pains = [row, ...(d.pains || []).filter((n) => n.id !== editing)]
    })
    noteDialog.current?.close()
    notify('已记入痛点本')
  }
  const scope = starters.filter(
    (e) => (!lane || e.lane === lane) && (!region || region === e.region),
  )
  const chosen = (r: RefItem) => existing(picked, r)
  const selection = (r: RefItem) => (
    <button
      className="rd-pick"
      aria-pressed={chosen(r)}
      aria-label={(chosen(r) ? '移出方案 ' : '加入方案 ') + r.name}
      onClick={() => pick(r)}
    >
      {chosen(r) ? <Check size={15} /> : <Plus size={15} />}
      {chosen(r) ? '已选' : '加入方案'}
    </button>
  )
  const star = (r: RefItem) => (
    <button
      className="rd-save"
      aria-pressed={existing(saved, r)}
      aria-label={'收藏线索 ' + r.name}
      onClick={() => save(r)}
    >
      <Bookmark size={16} fill={existing(saved, r) ? 'currentColor' : 'none'} />
    </button>
  )
  const open = (e: Entry) => {
    detail(e)
    sourceDialog.current?.showModal()
  }
  const actions = (
    <div className="rd-actions">
      <button
        onClick={() => {
          error('')
          clipDialog.current?.showModal()
        }}
      >
        <Link2 size={16} />
        收录链接
      </button>
      <button className="primary" onClick={() => addProblem()}>
        <NotebookPen size={16} />
        记个痛点
      </button>
    </div>
  )
  const lead = text.pain.trim()

  return (
    <main className="rd">
      {path === '/ideas' && (
        <>
          <section className="rd-hero">
            <img src="/art/beacon.svg" alt="" fetchPriority="high" />
            <div className="rd-hero-copy">
              <button className="rd-over" onClick={() => go('/sources', '0')}>
                <Globe2 size={16} />
                全球灵感库 <i />
                {loaded ? number(catalog.length) + ' 条可查' : '正在载入目录'}
                <ChevronRight size={15} />
              </button>
              <h1>
                你遇到了
                <wbr />
                <span>什么麻烦？</span>
              </h1>
              <p>
                {preview
                  ? '说一件费时费力的事，让千问帮你找客户、算成本、试首单。'
                  : '从全球创客的做法里，找一个你能试的小生意。'}
              </p>
              <div className="rd-input">
                <textarea
                  rows={2}
                  aria-label="我的痛点"
                  placeholder="比如，每次给网店上新，光整理供货商的表格就要半天…"
                  value={text.pain}
                  maxLength={1200}
                  onChange={(e) => changePain(e.target.value)}
                  onKeyDown={(e) => {
                    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && lead)
                      start(text)
                  }}
                />
                <div>
                  <Voice
                    append={(s) => changePain((text.pain + s).slice(0, 1200))}
                  />
                  <button className="rd-keep" onClick={() => addProblem()}>
                    <NotebookPen size={15} />
                    记下来
                  </button>
                  <button
                    className={preview && lead ? 'rd-other' : 'rd-submit'}
                    disabled={!!lead && !loaded}
                    onClick={() =>
                      lead
                        ? start(text)
                        : document
                            .getElementById('inspirations')
                            ?.scrollIntoView({
                              block: 'start',
                              behavior: 'smooth',
                            })
                    }
                  >
                    {lead ? '匹配参考，做方案' : '先看别人的做法'}
                    <ArrowRight size={16} />
                  </button>
                  {preview && !!lead && (
                    <Analysis
                      input={text}
                      refs={picked}
                      hero
                      initialOpen={initial.current}
                      catalog={catalog}
                      loaded={loaded}
                      online={props.online}
                      notify={notify}
                      settings={props.settings}
                      onPlan={takePlan}
                    />
                  )}
                </div>
              </div>
            </div>
          </section>
          <div className="rd-ribbon">
            {[
              [Globe2, 'YC 创业项目', counted[2], 1],
              [Code2, '开源工具', counted[3], 2],
              [BookOpen, '课程与分享', counted[1], 3],
              [Radio, '创客动态', '按需更新', 4],
            ]
              .filter((a) => a[2] || !loaded)
              .map(([Icon, title, n, i]: any) => (
                <button
                  key={title}
                  onClick={() => {
                    set(i)
                    find('')
                    go('/sources', String(i))
                  }}
                >
                  <Icon size={18} />
                  <b>{title}</b>
                  <span>
                    {typeof n === 'number' ? (loaded ? number(n) : '…') : n}
                  </span>
                  <ChevronRight size={15} />
                </button>
              ))}
          </div>
          {issue && <button onClick={() => retry(reload + 1)}>{issue}</button>}
          <div className="rd-heading" id="inspirations">
            <h2>
              精选灵感 <small>{scope.length}</small>
            </h2>
            <div className="rd-actions">
              <select
                aria-label="地区"
                value={region}
                onChange={(e) => area(e.target.value)}
              >
                <option value="">全部地区</option>
                <option>国内</option>
                <option>海外</option>
              </select>
              <button onClick={() => go('/sources', '0')}>
                全部信源
                <ArrowUpRight size={14} />
              </button>
            </div>
          </div>
          <div className="rd-tabs">
            {['', ...Object.keys(lanes)].map((k) => (
              <button
                key={k}
                aria-pressed={lane === k}
                onClick={() => filter(k)}
              >
                {k || '全部'}
              </button>
            ))}
          </div>
          <div className="rd-gallery">
            {scope.map((e) => (
              <article key={e.id}>
                <button className="rd-poster" onClick={() => open(e)}>
                  <img src={'/art/' + lanes[e.lane] + '.svg'} alt="" />
                  <span>{e.lane}</span>
                </button>
                {star(e)}
                <div className="rd-story">
                  <small>
                    {e.region} · {e.source}
                  </small>
                  <button onClick={() => open(e)}>{e.detail!.title}</button>
                  <p>{e.detail!.who}</p>
                  <div>
                    <button className="rd-more" onClick={() => open(e)}>
                      看原文与做法
                      <ArrowRight size={14} />
                    </button>
                    {selection(e)}
                  </div>
                </div>
              </article>
            ))}
          </div>
          {!scope.length && (
            <div className="panel empty">
              当前选择下还没有精选。
              <button
                onClick={() => {
                  filter('')
                  area('')
                }}
              >
                查看全部
              </button>
            </div>
          )}
        </>
      )}
      {path === '/sources' && (
        <>
          <div className="rd-heading">
            <h1>全球信源</h1>
            {actions}
          </div>
          <p className="rd-copy">
            收录 {number(catalog.length)}{' '}
            条可检索的项目、工具与经验。你可以跨类别选择参考，再结合自己的问题做方案。
          </p>
          <div className="rd-tabs rd-source-tabs">
            {tabs.map((t, i) =>
              i === 1 && !preview ? null : (
                <button
                  key={t}
                  aria-pressed={tab === i}
                  onClick={() => {
                    find('')
                    set(i)
                    limit(batch)
                  }}
                >
                  {t}
                  {i === 5 ? ' ' + saved.length : ''}
                </button>
              ),
            )}
          </div>
          {issue && <button onClick={() => retry(reload + 1)}>{issue}</button>}
          {tab === 4 ? (
            <Channel
              onPick={pick}
              onSave={save}
              selected={picked}
              saved={saved}
            />
          ) : (
            <>
              <div className="rd-find">
                <Search size={18} />
                <input
                  aria-label="搜索全球信源"
                  placeholder="搜行业、公司、项目或一个问题，比如「电商库存」"
                  value={query}
                  onChange={(e) => {
                    find(e.target.value)
                    limit(batch)
                  }}
                />
                {query && (
                  <button aria-label="清空检索" onClick={() => find('')}>
                    <X size={16} />
                  </button>
                )}
                <small>{number(visible.length)} 条</small>
              </div>
              <div className="rd-suggest">
                {[
                  '电商',
                  '自媒体',
                  '教育',
                  '客户管理',
                  '餐饮',
                  'AI',
                  '创业',
                  '微信',
                ].map((t) => (
                  <button
                    key={t}
                    onClick={() => {
                      find(t)
                      limit(batch)
                    }}
                  >
                    {t}
                  </button>
                ))}
              </div>
              <details className="rd-credit">
                <summary>收录口径与来源署名</summary>
                <p>
                  按链接去重。项目索引只包含名称、原站链接和目录标签，不能据此判断收入或可用性。精选卡片的做法和客户均为待验证的编辑建议。课程按主题索引，社区动态按需更新。
                </p>
                <p>公开版未附带 YC 索引。如有授权，可自行提供本机数据。</p>
                <p>
                  自托管工具索引改编自{' '}
                  <a
                    href="https://stack127.com/"
                    target="_blank"
                    rel="noreferrer"
                  >
                    stack127
                  </a>{' '}
                  ·{' '}
                  <a
                    href="https://creativecommons.org/licenses/by/4.0/"
                    target="_blank"
                    rel="noreferrer"
                  >
                    CC BY 4.0
                  </a>
                  ，筛选去重并补充中文标签。中文项目摘自{' '}
                  <a
                    href="https://github.com/spectramaster/Awesome-Chinese-Repos"
                    target="_blank"
                    rel="noreferrer"
                  >
                    Awesome Chinese Repos
                  </a>
                  。
                </p>
              </details>
              <div className="rd-index">
                {visible.slice(0, count).map((e) => (
                  <article key={e.id}>
                    <div className="rd-kind">{dataTitle(e)}</div>
                    <div className="rd-row-main">
                      <button onClick={() => open(e)}>
                        {e.detail?.title || e.name}
                      </button>
                      <p>{e.fact}</p>
                      {linkMeta(e)}
                      {e.fallback && (
                        <a
                          className="rd-link"
                          href={e.fallback}
                          target="_blank"
                          rel="noreferrer"
                        >
                          　作者存档 ↗
                        </a>
                      )}
                    </div>
                    <div className="rd-actions">
                      {star(e)}
                      {selection(e)}
                    </div>
                  </article>
                ))}
              </div>
              {!visible.length && (
                <div className="panel empty">
                  <p>
                    {!loaded
                      ? '正在读取目录…'
                      : query
                        ? '暂未找到匹配内容。换个关键词，或添加一条你自己的线索。'
                        : '从灵感卡片或创客动态中收藏值得继续看的内容。'}
                  </p>
                  <button
                    onClick={() => {
                      find('')
                      set(0)
                    }}
                  >
                    查看全部
                  </button>
                </div>
              )}
              {visible.length > count && (
                <button
                  className="rd-next"
                  onClick={() => limit(count + batch)}
                >
                  再看 {Math.min(batch, visible.length - count)} 条{' '}
                  <ChevronDown size={14} />
                </button>
              )}
            </>
          )}
        </>
      )}
      {path === '/pains' && (
        <>
          <div className="rd-heading">
            <h1>痛点本</h1>
            {actions}
          </div>
          <p className="rd-copy">
            记下最近一次让你重复劳动的事、谁也在做、现在花多久。先从自己熟悉的场景开始。
          </p>
          <div className="rd-notes">
            {db.pains?.map((r) => (
              <article className="panel" key={r.id}>
                <small>
                  {dateLabel(r.created)} · {r.who || '待确定客户'}
                </small>
                <h3>{r.pain}</h3>
                <p>{r.resources}</p>
                <div className="rd-actions">
                  <button
                    className="primary"
                    onClick={() =>
                      start(
                        { pain: r.pain, who: r.who, resources: r.resources },
                        [],
                      )
                    }
                  >
                    匹配参考
                    <ArrowRight size={14} />
                  </button>
                  <button onClick={() => addProblem(r)}>编辑</button>
                  <button
                    aria-label="删除痛点"
                    onClick={() => {
                      if (confirm('删除这条痛点？已存方案会保留。'))
                        update((d) => {
                          d.pains = d.pains?.filter((a) => a.id !== r.id)
                        })
                    }}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </article>
            ))}
          </div>
          {!db.pains?.length && (
            <div className="panel empty rd-blank">
              <img src="/art/writing.svg" alt="" />
              <h2>第一次，先记一句就好。</h2>
              <p>例如「每周给书店公众号排版，都要重调一次字号和间距。」</p>
              <button className="primary" onClick={() => addProblem()}>
                写下第一条
              </button>
            </div>
          )}
          <button onClick={() => go('/plan')}>
            查看我的方案 · {db.books?.length || 0}
            <ArrowRight size={16} />
          </button>
        </>
      )}
      {path === '/plan' && (
        <Desk
          {...props}
          {...{ text, change, picked, choose, catalog, loaded, past, restore }}
        />
      )}
      {picked.length > 0 && ['/ideas', '/sources'].includes(path) && (
        <div className="rd-tray">
          <span>参考 {picked.length} / 3</span>
          {picked.map((r) => (
            <button key={r.id} onClick={() => pick(r)}>
              <span>{r.name}</span>
              <X size={14} />
            </button>
          ))}
          <button
            className="rd-submit"
            onClick={() => start(text, picked, false)}
          >
            组合成方案
            <ArrowRight size={14} />
          </button>
          <button aria-label="清空参考" onClick={() => choose([])}>
            <X size={16} />
          </button>
        </div>
      )}
      <dialog
        ref={sourceDialog}
        className="rd-dialog"
        aria-label="灵感详情"
        onClick={(e) => {
          if (e.target === sourceDialog.current) sourceDialog.current.close()
        }}
      >
        {selected && (
          <section>
            {selected.detail && (
              <img
                className="rd-dialog-img"
                src={'/art/' + lanes[selected.lane] + '.svg'}
                alt=""
              />
            )}
            <button
              className="rd-close"
              aria-label="关闭灵感"
              onClick={() => sourceDialog.current?.close()}
            >
              <X size={18} />
            </button>
            <div className="rd-inner">
              <small>
                {selected.kind} · {selected.detail?.checked || '目录线索'}
              </small>
              <h2>{selected.detail?.title || selected.name}</h2>
              <p>{selected.fact}</p>
              {linkMeta(selected)}
              {selected.fallback && (
                <a
                  className="rd-link"
                  href={selected.fallback}
                  target="_blank"
                  rel="noreferrer"
                >
                  　可读存档 ↗
                </a>
              )}
              <div className="rd-offset">
                <b>可以借鉴的做法</b>
                <p>{selected.pattern}</p>
                {selected.detail && (
                  <>
                    <b>找谁试</b>
                    <p>{selected.detail.who}</p>
                    <b>先交付什么</b>
                    <p>{selected.detail.offer}</p>
                  </>
                )}
                <small>以上为编辑建议，付费意愿待验证。</small>
              </div>
              <div className="rd-actions">
                {star(selected)}
                {selection(selected)}
                {selected.detail ? (
                  <button className="primary" onClick={() => example(selected)}>
                    用这个例子做方案
                    <ArrowRight size={16} />
                  </button>
                ) : (
                  <button
                    className="primary"
                    onClick={() => {
                      sourceDialog.current?.close()
                      start(text, [justRef(selected)], false)
                    }}
                  >
                    带入方案工坊
                  </button>
                )}
              </div>
            </div>
          </section>
        )}
      </dialog>
      <dialog ref={noteDialog} className="rd-dialog" aria-label="记录痛点">
        <div className="rd-inner">
          <h2>{editing ? '编辑痛点' : '记个痛点'}</h2>
          <button
            className="rd-close"
            aria-label="关闭痛点"
            onClick={() => noteDialog.current?.close()}
          >
            <X size={17} />
          </button>
          <label>
            哪件事最麻烦？
            <textarea
              autoFocus
              rows={4}
              value={problem.pain}
              maxLength={1200}
              onChange={(e) => draft({ ...problem, pain: e.target.value })}
              placeholder="上一次发生在什么时候？你怎么处理的？"
            />
          </label>
          <label>
            还有谁遇到过？
            <input
              maxLength={300}
              value={problem.who}
              onChange={(e) => draft({ ...problem, who: e.target.value })}
              placeholder="选填，比如做跨境电商的小店主"
            />
          </label>
          <label>
            你手里有什么条件？
            <input
              maxLength={600}
              value={problem.resources}
              onChange={(e) => draft({ ...problem, resources: e.target.value })}
              placeholder="选填，比如会用 Excel、每天有一小时"
            />
          </label>
          {unsafeText(JSON.stringify(problem)) && (
            <p className="warn">请移除密钥和登录信息。</p>
          )}
          <div className="rd-actions">
            <button
              className="primary"
              disabled={
                !problem.pain.trim() || unsafeText(JSON.stringify(problem))
              }
              onClick={onNote}
            >
              存入痛点本
            </button>
            <button
              onClick={() => {
                noteDialog.current?.close()
                go('/pains')
              }}
            >
              查看痛点本
            </button>
          </div>
        </div>
      </dialog>
      <dialog className="rd-dialog" ref={clipDialog} aria-label="收录链接">
        <form
          className="rd-inner"
          onSubmit={(e) => {
            e.preventDefault()
            const form = e.currentTarget,
              data = new FormData(form)
            const url = String(data.get('url')).trim()
            const s = reference.safeParse({
              id: 'clip-' + uid(),
              name: String(data.get('name')),
              source: '我的链接',
              kind: '个人摘录',
              url,
              fact: String(data.get('fact')),
              pattern: '本人摘录，使用前需要回到原文核对。',
            })
            if (!s.success || unsafeText(JSON.stringify(s.data))) {
              error('请使用公开 HTTPS 原文链接，移除追踪参数、密钥和私人信息。')
              return
            }
            if (existing(saved, s.data)) {
              error('已经收藏过这个链接。')
              return
            }
            save(s.data)
            form.reset()
            clipDialog.current?.close()
            find('')
            set(5)
            go('/sources', '5')
          }}
        >
          <h2>收录一条自己的来源</h2>
          <button
            type="button"
            className="rd-close"
            aria-label="关闭收录"
            onClick={() => clipDialog.current?.close()}
          >
            <X size={17} />
          </button>
          <label>
            标题
            <input name="name" maxLength={100} required />
          </label>
          <label>
            原文链接
            <input name="url" type="url" placeholder="https://" required />
          </label>
          <label>
            值得借鉴的地方
            <textarea rows={4} name="fact" maxLength={600} required />
          </label>
          <p className="muted">只保存你的摘录和链接，不会自动读取页面。</p>
          {clipErr && (
            <p role="alert" className="warn">
              {clipErr}
            </p>
          )}
          <button className="primary">保存到收藏</button>
        </form>
      </dialog>
    </main>
  )
}
