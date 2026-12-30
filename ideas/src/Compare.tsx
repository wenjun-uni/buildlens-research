import {
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import {
  ArrowLeftRight,
  ArrowUpRight,
  Bookmark,
  BookOpen,
  Check,
  Download,
  ExternalLink,
  FileText,
  FlaskConical,
  Plus,
  Search,
  X,
} from 'lucide-react'
import labels from '../data/labels.zh-CN.json'
import { pathOf, seedId, seeds, toggle } from './model'
import { dateLabel, redact, saveFile } from './utils'
import { mainlandPlan } from './mainlandModel'
import type { Case, Claim, DB, Role, Update } from './types'
import './compare.css'

type Props = {
  db: DB
  update: Update
  go: (path: string, edit?: string) => void
  notify: (s: string) => void
  ids: string[]
  setIds: (ids: string[]) => void
}
type Entry = { id: string; c: Case; draft?: string; version?: number }
type Inspection = { id: string; refs: string[]; subject: string }
const curated: Entry[] = seeds.map((c) => ({ id: seedId(c), c }))
const example = ['fly-pieter', 'genaipi'].map((slug) =>
  curated.find(({ c }) => c.slug === slug)!,
)
const displayName = ({ c, version }: Entry) =>
  version ? c.name + ' · V' + version : c.name
const dimensions = Object.entries(labels.sections)
const groups = [
  ['全部维度', dimensions],
  ['产品起点', dimensions.slice(0, 3)],
  ['开发实现', dimensions.slice(3, 7)],
  ['商业与增长', dimensions.slice(7, 10)],
  ['复现与迁移', dimensions.slice(10)],
] as const
const views = ['关键差异', '12 个维度', '试做方案', '原始证据']
const roles = Object.keys(labels.roles) as Role[]
const kinds: Record<string, string> = {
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
const amount = (metric: NonNullable<Case['metric']>) =>
  metric.amount.toLocaleString('zh-CN', { maximumFractionDigits: 20 }) +
  ' ' +
  metric.currency
const attribution = (entry: Entry, claim: Claim) =>
  claim.kind === 'analysis' && entry.draft
    ? '草稿分析'
    : labels.kinds[claim.kind]
function revenueNote(items: Entry[]) {
  const metrics = items.flatMap(({ c }) => (c.metric ? [c.metric] : []))
  if (!metrics.length) return '这些项目均未披露可比较的收入数字。'
  if (new Set(metrics.map((m) => m.kind)).size > 1)
    return '指标口径不同，金额不能直接比较。'
  if (metrics.length < items.length) return '未披露的收入不能按零计算。'
  if (new Set(metrics.map((m) => m.currency)).size > 1)
    return '币种不同，不能直接比较金额。'
  return '请核对统计周期与到账依据。'
}

// Export the full set of dimensions, independent of the current screen filters.
// Only validated project sources are included, never personal correction notes.
function comparisonMarkdown(items: Entry[], role: Role) {
  const escapeText = (s: string) =>
    redact(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/([\\`_*\[\]#~|!])/g, '\\$1')
      .replace(/[\r\n]+/g, ' ')
  const body = ['# BuildLens · 项目对比', revenueNote(items)]
  const row = (label: string, describe: (item: Entry) => string) =>
    '| ' + [label, ...items.map(describe)].map(escapeText).join(' | ') + ' |'
  const claim = (entry: Entry, x: Claim) =>
    [x.text, attribution(entry, x), ...x.refs].join(' · ')
  body.push(
    [
      row('项目', displayName),
      '| ' +
        Array(items.length + 1)
          .fill('---')
          .join(' | ') +
        ' |',
      row('版本', ({ draft, c }) =>
        draft ? '私人草稿，待复核 · ' + draft : '精选 · ' + c.checkedAt,
      ),
      row('作者', ({ c }) => c.by),
      row('商业数字', ({ c: { metric: m } }) =>
        m
          ? [
              kinds[m.kind],
              amount(m),
              origins[m.attribution],
              m.period,
              m.limit,
              ...m.refs,
            ].join(' · ')
          : '未披露可比较的收入数字',
      ),
      row('关键判断', (e) => claim(e, e.c.verdict)),
      row('复现门槛', ({ c }) => c.constraint),
      ...dimensions.map(([key, label]) =>
        row(label, (e) => claim(e, e.c.sections[key])),
      ),
    ].join('\n'),
  )
  body.push(
    '## 试做方案 · ' + labels.roles[role],
    '精选练习由 BuildLens 编写。私人草稿中的练习待复核。国内市场假设仍待验证。',
    [
      row('项目', displayName),
      '| ' +
        Array(items.length + 1)
          .fill('---')
          .join(' | ') +
        ' |',
      row(
        '动手做',
        ({ c }) =>
          c.experiments[role].minutes + ' 分钟 · ' + c.experiments[role].action,
      ),
      row('产物', ({ c }) => c.experiments[role].deliverable),
      row('验证信号', ({ c }) => c.experiments[role].signal),
      row('若不成立', ({ c }) => c.experiments[role].ifNot),
      row('国内市场假设', ({ id, c }) => mainlandPlan(c, id).plan.hypothesis),
    ].join('\n'),
  )
  for (const item of items) {
    body.push(
      '## ' +
        escapeText(displayName(item)) +
        ' · 来源 · ' +
        escapeText(item.id),
    )
    for (const s of item.c.sources)
      body.push('- ' + [s.id, s.name, s.at, s.url].map(escapeText).join(' · '))
  }
  return body.join('\n\n') + '\n'
}

function Cover({ entry }: { entry: Entry }) {
  return entry.draft ? (
    <span className="vs-folio">
      <FileText size={26} />
    </span>
  ) : (
    <img alt="" src={'/art/' + entry.c.slug + '.svg'} />
  )
}
function Modal({
  title,
  close,
  children,
}: {
  title: string
  close: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const el = ref.current!
    el.showModal()
    el.querySelector('input')?.focus()
    return () => el.close()
  }, [])
  return (
    <dialog
      className="vs-modal"
      ref={ref}
      aria-labelledby="vs-heading"
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div className="vs-body">
        <div className="vs-line">
          <h2 id="vs-heading">{title}</h2>
          <button aria-label="关闭" className="vs-icon" onClick={close}>
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}

export function Compare({ db, update, go, notify, ids, setIds }: Props) {
  const [view, setView] = useState(0)
  const [group, setGroup] = useState(0)
  const [unknown, setUnknown] = useState(false)
  const { role } = db
  const [pick, setPick] = useState<number | null>(null)
  const [query, setQuery] = useState('')
  const [inspection, inspect] = useState<Inspection | null>(null)

  const choices = useMemo(() => {
    const counts = new Map<string, number>()
    const drafts: Entry[] = []
    for (const v of [...db.versions].sort((a, b) =>
      a.createdAt.localeCompare(b.createdAt),
    )) {
      const version = (counts.get(v.researchId) ?? 0) + 1
      counts.set(v.researchId, version)
      if (v.case)
        drafts.push({
          id: v.id,
          c: v.case,
          version,
          draft: dateLabel(v.createdAt),
        })
    }
    return curated.concat(drafts.reverse())
  }, [db.versions])
  const chosen = choices
    .filter((e) => ids.includes(e.id))
    .sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id))
    .slice(0, 3)
  const items = chosen.length ? chosen : example
  const selected = items.map((e) => e.id)
  const inspected = items.find((e) => e.id === inspection?.id)
  const filtered = groups[group][1].filter(
    ([key]) =>
      !unknown || items.some(({ c }) => c.sections[key].kind === 'unknown'),
  )
  const options = choices.filter(({ c }) =>
    [c.name, c.category, c.by, c.question]
      .join(' ')
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  )
  const openPicker = (index: number) => {
    setQuery('')
    setPick(index)
  }
  function exportAll() {
    if (
      items.some((e) => e.draft) &&
      !confirm('对比表包含私人草稿，请在分享前检查内容。继续导出？')
    )
      return
    saveFile('BuildLens-项目对比.md', comparisonMarkdown(items, role))
    notify('已生成包含全部 12 个维度的对比表')
  }
  function references(entry: Entry, refs: string[], subject: string) {
    if (!refs.length) return null
    return (
      <button
        className="vs-refs"
        onClick={() => inspect({ id: entry.id, refs, subject })}
        aria-label={'查看 ' + entry.c.name + ' 的来源 ' + refs.join('、')}
      >
        <BookOpen size={13} />
        {refs.join(' · ')}
      </button>
    )
  }
  function displayClaim(entry: Entry, claim: Claim) {
    return (
      <>
        <p>{claim.text}</p>
        <div className="vs-credit">
          <span data-status={claim.kind}>{attribution(entry, claim)}</span>
          {references(entry, claim.refs, claim.text)}
        </div>
      </>
    )
  }
  function revenue(entry: Entry) {
    const m = entry.c.metric
    if (!m)
      return (
        <>
          <strong className="vs-no-amount">未披露收入数字</strong>
          {displayClaim(entry, entry.c.sections.revenue)}
        </>
      )
    return (
      <>
        <div className="vs-credit">
          <span>{kinds[m.kind]}</span>
          <span data-status={m.attribution}>{origins[m.attribution]}</span>
          {references(entry, m.refs, entry.c.sections.revenue.text)}
        </div>
        <strong className="vs-amount">{amount(m)}</strong>
        <p className="vs-period">{m.period}</p>
        <p>{m.limit}</p>
      </>
    )
  }
  function sourceList(entry: Entry, refs?: string[]) {
    return entry.c.sources
      .filter((s) => !refs || refs.includes(s.id))
      .map((s) => (
        <div key={s.id} className="vs-source">
          <a target="_blank" rel="noreferrer noopener" href={s.url}>
            <b>{s.id}</b>
            <span>{s.name}</span>
            <ExternalLink size={14} />
          </a>
          <p>{s.at}</p>
          {db.corrections.some(
            (x) => x.versionId === entry.id && x.sourceId === s.id,
          ) && <small>你已为这条来源记录勘误</small>}
        </div>
      ))
  }
  function row(
    title: string,
    render: (entry: Entry) => ReactNode,
    note?: string,
  ) {
    return (
      <section className="vs-row" key={title}>
        <div className="vs-row-heading">
          <h2>{title}</h2>
          {note && <span>{note}</span>}
        </div>
        <div className="vs-grid">
          {items.map((entry) => (
            <article key={entry.id}>
              <h3 className="vs-caption">{displayName(entry)}</h3>
              {render(entry)}
            </article>
          ))}
        </div>
      </section>
    )
  }
  return (
    <main className="vs" data-size={items.length}>
      <div className="vs-line vs-intro">
        <div>
          <h1>项目对比</h1>
          <p>
            {!chosen.length
              ? '先看一组示例，也可以换成你关心的项目。'
              : items.length === 1
                ? '再选一个项目，看看差异在哪里。'
                : '对照商业数字、原始证据和你能亲手验证的部分。'}
          </p>
        </div>
        <div className="vs-actions">
          {items.length > 1 && (
            <button onClick={exportAll}>
              <Download size={16} />
              导出 Markdown
            </button>
          )}
          {items.length < 3 && (
            <button
              className="vs-dark"
              onClick={() => openPicker(items.length)}
            >
              <Plus size={17} />
              添加项目
            </button>
          )}
        </div>
      </div>

      <div className="vs-grid vs-cards">
        {items.map((entry, i) => {
          const { c, id, draft } = entry
          const saved = db.bookmarks.some((x) => x.targetId === id)
          return (
            <article key={id} className="vs-card">
              <button
                className="vs-detail"
                onClick={() => go(pathOf(id))}
                aria-label={'查看 ' + c.name + ' 详情'}
              >
                <Cover entry={entry} />
                <span className="vs-name">
                  <small>{draft ? '私人草稿 · 待复核' : c.category}</small>
                  <strong>
                    {displayName(entry)} <ArrowUpRight size={16} />
                  </strong>
                  <small>{c.by}</small>
                </span>
              </button>
              <div className="vs-line vs-controls">
                <small>
                  {draft ? draft : c.checkedAt + ' 核对'} · {c.sources.length}{' '}
                  条来源
                </small>
                <div className="vs-actions">
                  <button
                    onClick={() => openPicker(i)}
                    className="vs-icon"
                    title="更换项目"
                    aria-label={'更换 ' + c.name}
                  >
                    <ArrowLeftRight size={16} />
                  </button>
                  <button
                    className="vs-icon"
                    onClick={() => {
                      update((d) => toggle(d, id))
                      notify(saved ? '已取消收藏' : '已加入收藏')
                    }}
                    aria-pressed={saved}
                    aria-label={(saved ? '取消收藏 ' : '收藏 ') + c.name}
                    title={saved ? '取消收藏' : '收藏'}
                  >
                    <Bookmark
                      size={16}
                      fill={saved ? 'currentColor' : 'none'}
                    />
                  </button>
                  {items.length > 1 && (
                    <button
                      className="vs-icon"
                      onClick={() => setIds(selected.filter((x) => x !== id))}
                      aria-label={'移除 ' + c.name}
                      title="移出对比"
                    >
                      <X size={17} />
                    </button>
                  )}
                </div>
              </div>
            </article>
          )
        })}
        {items.length === 1 && (
          <button className="vs-empty" onClick={() => openPicker(1)}>
            <Plus size={23} />
            选择第二个项目
          </button>
        )}
      </div>
      {items.length > 1 && (
        <>
          <div className="vs-views" role="group" aria-label="对比视角">
            {views.map((v, i) => (
              <button
                key={v}
                onClick={() => setView(i)}
                aria-pressed={i === view}
              >
                {v}
              </button>
            ))}
          </div>
          {view === 1 && (
            <div className="vs-filter" role="group" aria-label="维度筛选">
              {groups.map(([name], i) => (
                <button
                  key={name}
                  aria-pressed={i === group}
                  onClick={() => setGroup(i)}
                >
                  {name}
                </button>
              ))}
              <label>
                <input
                  type="checkbox"
                  checked={unknown}
                  onChange={(e) => setUnknown(e.target.checked)}
                />
                仅看资料不足
              </label>
            </div>
          )}
          {view === 2 && (
            <div className="vs-filter" role="group" aria-label="试做目标">
              {roles.map((r) => (
                <button
                  key={r}
                  aria-pressed={role === r}
                  onClick={() => {
                    if (r !== role)
                      update((d) => {
                        d.role = r
                      })
                  }}
                >
                  {labels.roles[r]}
                </button>
              ))}
            </div>
          )}
          <div className="vs-sheet">
            {view === 0 && (
              <>
                {row('商业数字', revenue, revenueNote(items))}
                {row('关键判断', (e) => (
                  <>
                    <strong className="vs-question">{e.c.question}</strong>
                    {displayClaim(e, e.c.verdict)}
                  </>
                ))}
                {row('复现门槛', (e) => e.c.constraint)}
                {row('可迁移的点', (e) => displayClaim(e, e.c.sections.adapt))}
              </>
            )}
            {view === 1 &&
              (filtered.length ? (
                filtered.map(([key, label]) =>
                  row(label, (e) => displayClaim(e, e.c.sections[key])),
                )
              ) : (
                <div className="vs-clear">
                  <p>这一组没有标为「资料不足」的维度。</p>
                  <button onClick={() => setUnknown(false)}>
                    查看本组全部维度
                  </button>
                </div>
              ))}
            {view === 2 && (
              <>
                {row(
                  '动手做',
                  ({ c, id }) => (
                    <>
                      <strong className="vs-duration">
                        <FlaskConical size={15} />
                        {c.experiments[role].minutes} 分钟
                      </strong>
                      {c.experiments[role].action}
                      <button
                        className="vs-more"
                        onClick={() => go('/lab', id)}
                        aria-label={'在实验室试做 ' + c.name}
                      >
                        去实验室试做
                        <ArrowUpRight size={15} />
                      </button>
                    </>
                  ),
                  '精选练习由 BuildLens 编写，私人草稿中的练习待复核。',
                )}
                {row('目标产物', ({ c }) => c.experiments[role].deliverable)}
                {row('验证信号', ({ c }) => c.experiments[role].signal)}
                {row('若不成立', ({ c }) => c.experiments[role].ifNot)}
                {row(
                  '国内市场假设',
                  ({ c, id }) => mainlandPlan(c, id).plan.hypothesis,
                  '仅供试验，实际需求仍待验证。',
                )}
              </>
            )}
            {view === 3 &&
              row(
                '回到原文',
                (e) => (
                  <>
                    {sourceList(e)}
                    <button
                      className="vs-more"
                      onClick={() => go('/evidence', e.id)}
                      aria-label={'在证据库核查 ' + e.c.name}
                    >
                      去证据库核查
                      <ArrowUpRight size={15} />
                    </button>
                  </>
                ),
                '点击来源名称，在新标签页中核查。',
              )}
          </div>
        </>
      )}
      {pick !== null && (
        <Modal
          title={pick === items.length ? '添加项目' : '更换项目'}
          close={() => setPick(null)}
        >
          <label className="vs-search">
            <Search size={17} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              type="search"
              placeholder="搜索项目、作者或分类"
              aria-label="查找对比项目"
            />
          </label>
          <div className="vs-options">
            {options.map((e) => {
              const active = selected.includes(e.id)
              return (
                <button
                  key={e.id}
                  disabled={active}
                  onClick={() => {
                    const next = selected.slice()
                    next[pick] = e.id
                    setIds(next)
                    setPick(null)
                  }}
                >
                  <Cover entry={e} />
                  <span>
                    <strong>{displayName(e)}</strong>
                    <small>
                      {e.draft
                        ? '私人草稿 · ' + e.draft
                        : e.c.by + ' · ' + e.c.category}
                    </small>
                  </span>
                  {active ? <Check size={17} /> : <Plus size={17} />}
                </button>
              )
            })}
            {!options.length && <p>没有匹配的项目，换个关键词试试。</p>}
          </div>
          <small>可选 2 至 3 个项目。私人研究需有完整的 12 维草稿。</small>
        </Modal>
      )}
      {inspection && inspected && (
        <Modal
          title={inspected.c.name + ' · 引用来源'}
          close={() => inspect(null)}
        >
          <p className="vs-subject">{inspection.subject}</p>
          {sourceList(inspected, inspection.refs)}
          <button
            className="vs-more"
            onClick={() => go('/evidence', inspected.id)}
          >
            去证据库核查
            <ArrowUpRight size={15} />
          </button>
          <button className="vs-dark" onClick={() => go(pathOf(inspected.id))}>
            查看完整拆解
            <ArrowUpRight size={16} />
          </button>
        </Modal>
      )}
    </main>
  )
}
