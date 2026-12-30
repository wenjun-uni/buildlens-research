import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  ChevronRight,
  Copy,
  FileText,
  Flag,
  Globe2,
  Link2,
  ListFilter,
  MapPin,
  Search,
  SearchX,
  X,
} from 'lucide-react'
import labels from '../data/labels.zh-CN.json'
import { seeds, seedId, pathOf } from './model'
import { copyText, now, redact, uid } from './utils'
import { safeUrl } from './validate'
import type {
  DB,
  Case,
  Claim,
  Update,
  Evidence as Material,
  Source,
} from './types'
import './evidence.css'

type Props = {
  db: DB
  update: Update
  go: (path: string, edit?: string) => void
  notify: (s: string) => void
  initialId?: string
}
type Project = {
  id: string
  name: string
  version: string
  report?: Case
  materials: Material[]
}
type Reference = Claim & { title: string }
type Entry = {
  key: string
  project: Project
  id: string
  title: string
  locator: string
  date: string
  url?: string
  source?: Source
  material?: Material
  claims: Reference[]
  metric?: NonNullable<Case['metric']>
  notes: DB['corrections']
}
const metricNames: Record<string, string> = {
  arr_claim: '年化口径 ARR',
  first_customer: '首位客户金额',
  monthly_claim: '月度收入',
  mrr: '订阅月收入 MRR',
  gross_revenue: '总收入',
  profit: '利润',
  one_time: '一次性收入',
  gmv: '交易额 GMV',
}
const origins: Record<string, string> = {
  author: '作者自述',
  reported: '第三方转述',
  payment_connected: '支付源核实',
  independent: '独立核实',
}
const corrections = ['原文失效', '数字有误', '已有新版本']
const filters: Record<string, string> = {
  all: '全部类型',
  metric: '收入指标',
  observed: '页面可见',
  author: '本人自述',
  reported: '第三方转述',
  analysis: '分析判断',
  material: '补充材料与线索',
}
const keyOf = (p: string, id: string) => p + ':' + id
const compact = (text: string) =>
  text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s,，]/g, '')
const label = (p: Project, kind: Claim['kind']) =>
  kind === 'analysis' && !p.id.startsWith('seed/')
    ? '草稿分析'
    : labels.kinds[kind]

function makeIndex(db: DB) {
  const projects: Project[] = seeds.map((c) => ({
    id: seedId(c),
    name: c.name,
    version: '编辑精选',
    report: c,
    materials: [],
  }))
  // Keep each citation tied to its original version, including superseded drafts.
  const versions = new Map<string, typeof db.versions>()
  for (const v of db.versions) {
    if (!versions.has(v.researchId)) versions.set(v.researchId, [])
    versions.get(v.researchId)!.push(v)
  }
  for (const r of db.researches) {
    const group = versions.get(r.id) || []
    group.sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    group
      .map((v, i) => ({
        id: v.id,
        version:
          (v.case ? '私人草稿' : '待核线索') +
          ' V' +
          (i + 1) +
          (r.currentVersionId === v.id ? ' · 当前' : ''),
        name:
          v.case?.name ||
          v.evidence.find((e) => e.id === 'project')?.note ||
          r.question,
        report: v.case,
        materials: v.evidence.filter(
          (e) =>
            !(
              e.sourceKind === 'user' && ['question', 'project'].includes(e.id)
            ),
        ),
      }))
      .reverse()
      .forEach((p) => projects.push(p))
  }
  const flags = new Map<string, DB['corrections']>()
  for (const f of db.corrections) {
    const key = keyOf(f.versionId, f.sourceId)
    if (!flags.has(key)) flags.set(key, [])
    flags.get(key)!.push(f)
  }
  const entries: Entry[] = []
  for (const project of projects) {
    const c = project.report
    const claims: Reference[] = c
      ? [
          { title: '核心判断', ...c.verdict },
          ...Object.entries(labels.sections).map(([k, title]) => ({
            title,
            ...c.sections[k],
          })),
        ]
      : []
    const add = (id: string, source?: Source, material?: Material) => {
      const key = keyOf(project.id, id)
      const url = source?.url || material?.url
      entries.push({
        project,
        key,
        id,
        source,
        material,
        notes: flags.get(key) || [],
        title: source?.name ?? material!.sourceTitle,
        locator: source?.at ?? material!.locator,
        date: source ? c!.checkedAt : material!.accessedAt.slice(0, 10),
        url: url && safeUrl(url) ? url : undefined,
        claims: source ? claims.filter((t) => t.refs.includes(id)) : [],
        metric: source && c?.metric?.refs.includes(id) ? c.metric : undefined,
      })
    }
    const byId = new Map(project.materials.map((e) => [e.id, e]))
    for (const s of c?.sources || []) {
      add(s.id, s, byId.get(s.id))
      byId.delete(s.id)
    }
    for (const e of byId.values()) add(e.id, undefined, e)
  }
  return { projects, entries }
}

function metricText(m: NonNullable<Case['metric']>) {
  return [
    origins[m.attribution],
    metricNames[m.kind],
    m.amount.toLocaleString('zh-CN', { maximumFractionDigits: 20 }) +
      ' ' +
      m.currency,
    m.period,
    m.limit,
  ].join(' · ')
}
function claimText(e: Entry, c: Reference) {
  return [c.title, label(e.project, c.kind), c.text].join(' ')
}
function matches(e: Entry, type: string, term: string) {
  if (type === 'metric' && !e.metric) return false
  if (type === 'material' && e.source) return false
  if (
    !['all', 'metric', 'material'].includes(type) &&
    !e.claims.some((c) => c.kind === type)
  )
    return false
  if (!term) return true
  return [
    e.project.name,
    e.project.report?.by,
    e.title,
    e.locator,
    e.date,
    e.url,
    e.material?.note,
    e.metric && metricText(e.metric),
    ...e.notes.map((f) => f.reason),
    ...e.claims.map((c) => claimText(e, c)),
  ].some((s) => s && compact(s).includes(term))
}

function SourceDetails({
  entry: e,
  go,
  update,
  notify,
  term,
  type,
  pinned,
  jump,
  back,
}: Pick<Props, 'go' | 'update' | 'notify'> & {
  entry: Entry
  term: string
  type: string
  pinned: string
  jump: (id: string, claim: string) => void
  back: () => void
}) {
  const { project: p, metric: m, source: s, material } = e
  const seed = p.id.startsWith('seed/')
  const domain = e.url ? new URL(e.url).hostname : ''
  const [showFlags, setShowFlags] = useState(false)
  function toggle(reason: string) {
    const removed = e.notes.filter((f) => f.reason === reason)
    if (
      removed.length &&
      !confirm('要移除这条来源的「' + reason + '」标记吗？')
    )
      return
    update((d) => {
      if (removed.length)
        d.corrections = d.corrections.filter(
          (f) => !removed.some((r) => r.id === f.id),
        )
      else if (
        !d.corrections.some(
          (f) =>
            f.versionId === p.id && f.sourceId === e.id && f.reason === reason,
        )
      ) {
        d.corrections.push({
          id: uid(),
          versionId: p.id,
          sourceId: e.id,
          reason,
          createdAt: now(),
        })
      }
    })
    notify(removed.length ? '已移除勘误标记' : '已记录到我的资料，仅自己可见')
  }
  function copy() {
    const lines = [
      p.name + ' · ' + p.version,
      e.title + ' · ' + e.date,
      '原文定位　' + e.locator,
      !seed && '私人草稿引用，需核对原文。',
      m && metricText(m),
      ...e.claims.map((c) => claimText(e, c) + ' [' + c.refs.join('、') + ']'),
    ]
    const text = redact(lines.filter(Boolean).join('\n'))
    // The validated URL may rely on a public query parameter such as a video ID.
    void copyText(e.url ? text + '\n' + e.url : text, notify)
  }
  const rank = (c: Reference) =>
    Number(c.title === pinned) * 4 +
    Number(c.kind === type) * 2 +
    Number(!!term && compact(claimText(e, c)).includes(term))
  const claims = [...e.claims].sort((a, b) => rank(b) - rank(a))
  return (
    <article className="ev-reader" aria-labelledby="ev-source-title">
      <button type="button" className="ev-back" onClick={back}>
        <ArrowLeft size={16} /> 返回来源列表
      </button>
      <div className="ev-project">
        <button className="ev-route" onClick={() => go(pathOf(p.id))}>
          {p.name}
          <ArrowUpRight size={15} />
        </button>
        <span>
          {p.version}
          {s && ' · 来源 ' + s.id}
        </span>
        <span>
          {seed ? '核对' : s ? '报告标注' : '登记'}于 {e.date}
        </span>
      </div>
      <h2 id="ev-source-title" tabIndex={-1}>
        {e.title}
      </h2>
      <div className="ev-actions">
        {e.url ? (
          <a
            href={e.url}
            aria-label={(s ? '打开原文' : '打开链接') + ' · ' + domain}
            target="_blank"
            rel="noopener noreferrer"
            title={e.url}
          >
            <Globe2 size={15} />
            <span>{domain}</span>
            <ArrowUpRight size={15} />
          </a>
        ) : (
          <span>
            <FileText size={15} /> 我的材料
          </span>
        )}
        {s && (
          <>
            <button
              aria-label="复制来源及关联判断"
              title="复制来源及关联判断"
              onClick={copy}
            >
              <Copy size={15} />
              <span>复制</span>
            </button>
            <button
              aria-expanded={showFlags}
              aria-controls="ev-flag-options"
              onClick={() => setShowFlags(!showFlags)}
              className={e.notes.length ? 'ev-flagged' : ''}
            >
              <Flag size={15} fill={e.notes.length ? 'currentColor' : 'none'} />
              {e.notes.length ? '已勘误' : '标记勘误'}
            </button>
          </>
        )}
      </div>
      {s && (
        <div id="ev-flag-options" hidden={!showFlags}>
          <p>勘误只记在你的资料中。再次点击可移除。</p>
          <div>
            {corrections.map((reason) => {
              const active = e.notes.some((f) => f.reason === reason)
              return (
                <button
                  key={reason}
                  onClick={() => toggle(reason)}
                  aria-pressed={active}
                >
                  {active && <Check size={14} />}
                  {reason}
                </button>
              )
            })}
          </div>
        </div>
      )}
      {!showFlags && !!e.notes.length && (
        <p className="ev-flagged">{e.notes.map((f) => f.reason).join(' · ')}</p>
      )}
      <div className="ev-locator">
        <div>
          <MapPin size={16} />
          {s ? '原文定位' : '材料位置'}
        </div>
        <p>{e.locator}</p>
        {material && material.locator !== e.locator && (
          <p>登记位置　{material.locator}</p>
        )}
        {material?.note && <p className="ev-note">{material.note}</p>}
        {!seed && (
          <small>
            {s
              ? '草稿中的引用仍需对照原文。'
              : material?.sourceKind === 'link'
                ? '未读取网页正文。'
                : '这条材料尚未关联报告判断。'}
          </small>
        )}
      </div>
      {m && (
        <div className="ev-metric">
          <div>
            <b>{metricNames[m.kind]}</b>
            <span>{origins[m.attribution]}</span>
          </div>
          <p>
            <strong>
              {m.amount.toLocaleString('zh-CN', { maximumFractionDigits: 20 })}{' '}
              {m.currency}
            </strong>{' '}
            · {m.period}
          </p>
          <p>{m.limit}</p>
        </div>
      )}
      {s && (
        <>
          <h3>
            关联判断 <span>{claims.length}</span>
          </h3>
          <p className="ev-hint">
            {claims.length
              ? '以下是报告里的判断。同一说法被多次转述，仍只算一份依据。'
              : '这条来源仅作补充材料。'}
          </p>
          {claims.map((c) => (
            <section
              key={c.title}
              className={'ev-claim' + (c.title === pinned ? ' ev-pinned' : '')}
            >
              <div>
                <b>{c.title}</b>
                <span className={'ev-type ev-' + c.kind}>
                  {label(p, c.kind)}
                </span>
                {c.refs.length > 1 && (
                  <div className="ev-refs">
                    {c.refs.map((id) => (
                      <button
                        key={id}
                        disabled={id === e.id}
                        aria-current={id === e.id ? 'true' : undefined}
                        title={
                          p.report?.sources.find((source) => source.id === id)
                            ?.name
                        }
                        aria-label={
                          (id === e.id ? '当前来源 ' : '交叉查看来源 ') + id
                        }
                        onClick={() => jump(id, c.title)}
                      >
                        {id}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <p>{c.text}</p>
            </section>
          ))}
        </>
      )}
    </article>
  )
}

export function Evidence({ db, update, go, notify, initialId }: Props) {
  const { projects, entries } = useMemo(() => makeIndex(db), [db])
  const [project, setProject] = useState(initialId || '')
  const [type, setType] = useState('all')
  const [search, setSearch] = useState('')
  const [flagged, setFlagged] = useState(false)
  const [selected, setSelected] = useState('')
  const [pinned, setPinned] = useState('')
  const [reading, setReading] = useState(false)
  const listRef = useRef<HTMLDivElement>(null)
  const term = compact(search.trim())
  const projectId = projects.find((p) => p.id === project)?.id || ''
  const filtered = useMemo(
    () =>
      entries.filter(
        (e) =>
          (!projectId || e.project.id === projectId) &&
          (!flagged || e.notes.length) &&
          matches(e, type, term),
      ),
    [entries, projectId, flagged, type, term],
  )
  const active = filtered.find((e) => e.key === selected) || filtered[0]
  const flagCount = entries.filter((e) => e.notes.length).length
  function reset(id = '') {
    setProject(id)
    setType('all')
    setFlagged(false)
    setSearch('')
    setSelected('')
    setPinned('')
    setReading(false)
  }
  useEffect(() => reset(initialId), [initialId])
  useEffect(() => {
    if (!active) setReading(false)
    if (!reading || !active) {
      setPinned('')
      return
    }
    const el = document.getElementById('ev-source-title')
    el?.focus({ preventScroll: true })
    const root = el?.closest('.ev-reader')
    if (
      root &&
      (root.getBoundingClientRect().top < 55 ||
        window.matchMedia('(max-width: 900px)').matches)
    ) {
      root.scrollIntoView({ block: 'start' })
    }
    const list = listRef.current
    const item = list?.querySelector<HTMLElement>('[aria-current=true]')
    if (list && item) {
      const top =
        item.getBoundingClientRect().top - list.getBoundingClientRect().top
      if (top < 0 || top + item.offsetHeight > list.clientHeight)
        list.scrollTop += top
    }
  }, [active?.key, reading])
  function select(key: string, claim = '') {
    if (reading && key === active.key) {
      document.querySelector('.ev-reader')?.scrollIntoView({ block: 'start' })
    }
    setPinned(claim)
    setSelected(key)
    setReading(true)
  }
  function back() {
    setReading(false)
    requestAnimationFrame(() => {
      const item = listRef.current?.querySelector<HTMLElement>(
        '[aria-current=true]',
      )
      item?.focus({ preventScroll: true })
      item?.scrollIntoView({ block: 'center' })
    })
  }
  function jump(id: string, claim: string) {
    const key = keyOf(active.project.id, id)
    if (!filtered.some((e) => e.key === key)) {
      reset(active.project.id)
      notify('已显示本项目的全部来源，方便交叉核对')
    }
    select(key, claim)
  }
  return (
    <main className={'ev-page' + (reading && active ? ' ev-reading' : '')}>
      <div className="ev-top">
        <div>
          <h1>证据库</h1>
          <span>{entries.length} 条来源与材料</span>
        </div>
        <button
          className="ev-flags"
          aria-pressed={flagged}
          onClick={() => {
            setFlagged(!flagged)
            setReading(false)
          }}
        >
          <Flag size={16} />
          我的勘误 <b>{flagCount}</b>
        </button>
      </div>
      <div className="ev-filters">
        <div className="ev-find">
          <Search size={17} />
          <input
            type="search"
            aria-label="搜索证据"
            placeholder="搜索项目、来源或判断"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setReading(false)
            }}
          />
          {search && (
            <button onClick={() => setSearch('')} aria-label="清空搜索">
              <X size={16} />
            </button>
          )}
        </div>
        <div className="ev-projects">
          <ListFilter size={16} />
          <select
            aria-label="筛选项目"
            value={projectId}
            onChange={(e) => {
              setProject(e.target.value)
              setReading(false)
            }}
          >
            <option value="">全部项目</option>
            {projects.map((p) => (
              <option value={p.id} key={p.id}>
                {p.name.slice(0, 70)}
                {!p.id.startsWith('seed/') ? ' · ' + p.version : ''}
              </option>
            ))}
          </select>
        </div>
        <select
          aria-label="筛选证据类型"
          value={type}
          onChange={(e) => {
            setType(e.target.value)
            setReading(false)
          }}
        >
          {Object.entries(filters).map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
      </div>
      {active ? (
        <div className="ev-body">
          <div className="ev-list-wrap">
            <div className="ev-list-top">
              <strong aria-live="polite">
                来源列表 <span>{filtered.length}</span>
              </strong>
              {(term || flagged || projectId || type !== 'all') && (
                <button onClick={() => reset()}>重置筛选</button>
              )}
            </div>
            <div
              className="ev-list"
              ref={listRef}
              role="group"
              aria-label="来源列表"
            >
              {filtered.map((e) => (
                <button
                  key={e.key}
                  aria-current={e.key === active.key ? 'true' : undefined}
                  onClick={() => select(e.key)}
                >
                  <span className="ev-thumb">
                    {e.project.id.startsWith('seed/') ? (
                      <img
                        alt=""
                        src={'/art/' + e.project.report!.slug + '.svg'}
                      />
                    ) : (
                      <FileText size={21} />
                    )}
                  </span>
                  <span className="ev-item">
                    <span>
                      {e.project.name}
                      {e.source ? ' · ' + e.id : ' · ' + e.locator}
                      {!e.project.id.startsWith('seed/') &&
                        ' · ' + e.project.version}
                    </span>
                    <b>{e.title}</b>
                  </span>
                  {e.notes.length ? (
                    <Flag
                      size={15}
                      className="ev-flagged"
                      fill="currentColor"
                      aria-label="有我的勘误"
                    />
                  ) : e.metric ? (
                    <span className="ev-indicator">收入</span>
                  ) : (
                    <ChevronRight size={15} />
                  )}
                </button>
              ))}
            </div>
          </div>
          <SourceDetails
            key={active.key}
            entry={active}
            type={type}
            term={term}
            pinned={reading && selected === active.key ? pinned : ''}
            go={go}
            update={update}
            notify={notify}
            back={back}
            jump={jump}
          />
        </div>
      ) : (
        <section className="ev-empty">
          {flagged ? <Flag size={28} /> : <SearchX size={28} />}
          <h2>{flagged && !flagCount ? '还没有勘误记录' : '没有匹配的来源'}</h2>
          <p>
            {flagged && !flagCount
              ? '在来源详情里标记失效页面、数字错误或更新。'
              : '试试更短的关键词，或查看其他项目。'}
          </p>
          <button onClick={() => reset()}>查看全部来源</button>
          {projectId && (
            <button onClick={() => go(pathOf(projectId))}>
              <Link2 size={16} />
              回到项目
            </button>
          )}
        </section>
      )}
    </main>
  )
}
