import React, { useState } from 'react'
import {
  ChevronDown,
  Download,
  ExternalLink,
  GitCompare,
  History as Clock,
  Paperclip,
  Plus,
} from 'lucide-react'
import labels from '../data/labels.zh-CN.json'
import { pathOf, seedId, seeds } from './model'
import { dateLabel, redact, saveFile } from './utils'
import { safeUrl } from './validate'
import type { Case, Claim, DB, Evidence, Version, Role } from './types'
import './history.css'

type Props = {
  db: DB
  id: string
  go: (path: string) => void
  supplement: () => void
}
type Snapshot = {
  id: string
  title: string
  date: string
  kind: string
  question: string
  case?: Case
  evidence: Evidence[]
  gaps: string[]
  parentId?: string
}

const evidenceKinds = {
  user: '用户材料',
  web: '公开来源',
  link: '链接线索 · 未读取正文',
}
const metrics: Record<string, string> = {
  arr_claim: '年化口径 ARR',
  first_customer: '首位客户金额',
  monthly_claim: '月度收入',
  mrr: '订阅月收入 MRR',
  gross_revenue: '总收入',
  profit: '利润',
  one_time: '一次性收入',
  gmv: '交易额 GMV',
}

function snapshots(db: DB, v: Version): Snapshot[] {
  const study = db.researches.find((r) => r.id === v.researchId)
  const peers = db.versions
    .filter((p) => p.researchId === v.researchId)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  const anchors: Snapshot[] = seeds
    .filter((c) => peers.some((p) => p.parentId === seedId(c)))
    .map((c) => ({
      id: seedId(c),
      title: '精选底稿 · ' + c.name,
      date: c.checkedAt,
      kind: '编辑精选',
      question: c.question,
      case: c,
      evidence: [],
      gaps: [],
    }))
  return anchors.concat(
    peers.map((p, i) => ({
      ...p,
      title:
        'V' +
        (i + 1) +
        (study?.currentVersionId === p.id ? ' · 最新版' : ' · 历史版'),
      kind:
        p.status === 'partial'
          ? '待核线索'
          : p.gaps.some((gap) => gap.includes('外部草稿')) ||
              (i === 0 && study?.origin === 'external')
            ? '外部草稿，待复核'
            : 'AI 草稿，待复核',
      date: dateLabel(p.createdAt),
      question:
        p.evidence.find((e) => e.id === 'question')?.note ||
        p.case?.question ||
        study?.question ||
        '待核线索',
    })),
  )
}

// A source may supply only a calendar date. Do not add a fictitious local time.
const evidenceDate = (value: string) =>
  /^\d{4}-\d\d-\d\d$/.test(value) ? value : dateLabel(value)

function evidenceText(e: Evidence) {
  return [
    evidenceKinds[e.sourceKind] + ' · ' + e.sourceTitle,
    e.locator + ' · ' + evidenceDate(e.accessedAt),
    e.url,
    e.note,
  ]
    .filter(Boolean)
    .join('\n')
}

// Render user-supplied paragraphs as indented code in Markdown so raw HTML and
// embedded links are inert even if the file is opened in a rich text viewer.
function exportEvidence(snapshot: Snapshot, parent?: Snapshot) {
  if (!confirm('导出内容可能包含私人材料和转写，请在分享前检查。继续导出？'))
    return
  const block = (s: string) =>
    redact(s).replace(/\r\n?/g, '\n').replace(/^/gm, '    ')
  const rows = [
    '# BuildLens · ' + (snapshot.case ? '研究材料' : '待核线索'),
    snapshot.title + ' · ' + snapshot.kind + ' · ' + snapshot.date,
    '## 研究问题',
    block(snapshot.question),
  ]
  if (parent) rows.push('上一版', block(parent.title + ' · ' + parent.date))
  rows.push(
    '## 仍待核查',
    ...snapshot.gaps.map(block),
    '## 材料与定位',
    '用户材料仅记录原话，内容的真实性仍需核查。',
  )
  snapshot.evidence.forEach((e, i) =>
    rows.push('### 材料 ' + (i + 1), block(evidenceText(e))),
  )
  if (!snapshot.evidence.length) rows.push('暂未登记材料。')
  saveFile(
    'BuildLens-研究材料-' + snapshot.title.split(' ')[0] + '.md',
    rows.join('\n\n') + '\n',
  )
}

function LongText({ text }: { text: string }) {
  if (text.length <= 360 && text.split('\n').length < 8)
    return <div className="pre">{text}</div>
  return (
    <details className="hist-long">
      <summary>展开全文 · {text.length.toLocaleString('zh-CN')} 字符</summary>
      <div tabIndex={0} className="pre">
        {text}
      </div>
    </details>
  )
}

function Materials({ v }: { v: Snapshot }) {
  return (
    <>
      {v.gaps.length > 0 && (
        <section className="hist-gaps">
          <h3>仍待核查</h3>
          <ul>
            {v.gaps.map((g, i) => (
              <li key={i}>
                <LongText text={g} />
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="hist-evidence">
        <h3>研究材料 · {v.evidence.length}</h3>
        {v.evidence.some((e) => e.sourceKind === 'user') && (
          <p className="muted">
            用户材料只能说明说话者说了什么，内容是否属实仍需核查。
          </p>
        )}
        {!v.evidence.length && (
          <p className="muted">
            {v.case
              ? '本版没有额外材料，可在下方查看报告引用的来源。'
              : '暂未登记材料。可以补充原文、字幕或录音。'}
          </p>
        )}
        {v.evidence.map((e, i) => (
          <article key={e.id}>
            <small>
              材料 {i + 1} · {evidenceKinds[e.sourceKind]} ·{' '}
              {evidenceDate(e.accessedAt)}
            </small>
            <h4>{e.sourceTitle}</h4>
            <div className="muted">{e.locator}</div>
            {e.url && safeUrl(e.url) && (
              <a href={e.url} target="_blank" rel="noopener noreferrer">
                {e.url} <ExternalLink size={14} aria-label="新窗口打开" />
              </a>
            )}
            {e.note && <LongText text={e.note} />}
          </article>
        ))}
      </section>
    </>
  )
}

// Keep comparisons scoped to the selected versions, never project current
// attempts, source dates or amounts backwards onto a previous report.
function fields(v: Snapshot): Map<string, string> {
  const c = v.case,
    m = c?.metric
  const refs = (ids: string[]) =>
    ids.length ? ' · 来源 ' + ids.join('、') : ''
  const claim = (x: Claim) =>
    x.text +
    '\n' +
    (x.kind === 'analysis' && !v.id.startsWith('seed/')
      ? '草稿分析'
      : labels.kinds[x.kind]) +
    refs(x.refs)
  const result = new Map<string, string>()
  result.set('资料状态', v.kind)
  result.set('研究问题', v.question)
  if (c) {
    if (c.question !== v.question) result.set('报告问题', c.question)
    result.set('结论', claim(c.verdict))
    result.set(
      '商业数字与限制',
      m
        ? [
            (m.attribution === 'author' ? '作者自述' : '第三方转述') +
              ' · ' +
              metrics[m.kind] +
              ' · ' +
              m.amount.toLocaleString('zh-CN', { maximumFractionDigits: 20 }) +
              ' ' +
              m.currency,
            m.period,
            m.limit + refs(m.refs),
          ].join('\n')
        : '商业收入未披露',
    )
    result.set('复现条件', c.constraint)
    result.set('项目与作者', [c.name, c.by, c.category].join(' · '))
    result.set('资料核对日', c.checkedAt)
  }
  if (v.gaps.length) result.set('仍待核查', v.gaps.join('\n'))
  v.evidence.forEach((e, i) => result.set('材料 ' + (i + 1), evidenceText(e)))
  if (c) {
    c.sources.forEach((s) =>
      result.set('来源 ' + s.id, [s.name, s.at, s.url].join('\n')),
    )
    for (const [key, title] of Object.entries(labels.sections))
      result.set(title, claim(c.sections[key]))
    for (const key of Object.keys(labels.roles) as Role[]) {
      const t = c.experiments[key]
      result.set(
        labels.roles[key],
        [
          t.action,
          '产物　' + t.deliverable,
          '验证信号　' + t.signal,
          '若不成立　' + t.ifNot,
        ].join('\n'),
      )
    }
  }
  return result
}

function Compare({
  items,
  v,
  go,
}: {
  items: Snapshot[]
  v: Snapshot
  go: Props['go']
}) {
  const base =
    items.find((x) => x.id === v.parentId) ?? items.find((x) => x.id !== v.id)!
  const [left, setLeft] = useState(base.id)
  const [right, setRight] = useState(v.id)
  const [all, setAll] = useState(false)
  const pair = [
    items.find((x) => x.id === left) ?? base,
    items.find((x) => x.id === right) ?? v,
  ]
  const [a, b] = pair.map(fields)
  const rows = [...new Set([...a.keys(), ...b.keys()])]
  const changes = rows.filter((k) => a.get(k) !== b.get(k))
  const visible = all ? rows : changes
  return (
    <section className="hist-compare">
      <h2>版本对比</h2>
      <p className="muted">选择两版查看变更依据。实验记录跟随当时的版本。</p>
      <div className="hist-cols">
        {pair.map((p, i) => (
          <div key={i}>
            <label>
              {i === 0 ? '对照版本' : '查看版本'}
              <select
                value={p.id}
                onChange={(e) => {
                  const set = i === 0 ? setLeft : setRight
                  const swap = i === 0 ? setRight : setLeft
                  if (e.target.value === pair[1 - i].id) swap(p.id)
                  set(e.target.value)
                }}
              >
                {items.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.title} · {item.date}
                  </option>
                ))}
              </select>
            </label>
            <small>
              {p.kind} · {p.date}
            </small>
            {p.id !== v.id ? (
              <button className="plain blue" onClick={() => go(pathOf(p.id))}>
                打开{p.title.split(' ')[0]}
              </button>
            ) : (
              <span className="hist-here">正在查看</span>
            )}
          </div>
        ))}
      </div>
      <div className="row between hist-count">
        <strong role="status">
          {changes.length === 0
            ? '所列字段均相同'
            : changes.length + ' 个字段有变化'}
        </strong>
        <label>
          <input
            type="checkbox"
            checked={all}
            onChange={(e) => setAll(e.target.checked)}
          />{' '}
          显示相同字段
        </label>
      </div>
      {visible.map((k) => (
        <div className="hist-field" key={k}>
          <h3>{k}</h3>
          <div className="hist-cols">
            {[a, b].map((side, i) => (
              <div
                key={pair[i].id}
                className={side.get(k) !== undefined ? '' : 'muted'}
              >
                <small>{pair[i].title}</small>
                <LongText text={side.get(k) ?? '本版未提供'} />
              </div>
            ))}
          </div>
        </div>
      ))}
    </section>
  )
}

export function History(props: Props) {
  const version = props.db.versions.find((v) => v.id === props.id)
  if (!version) return null
  return <VersionView {...props} version={version} key={version.id} />
}

function VersionView({
  db,
  version,
  go,
  supplement,
}: Props & { version: Version }) {
  const [panel, show] = useState<'materials' | 'compare' | null>(null)
  const items = snapshots(db, version)
  const v = items.find((x) => x.id === version.id)!
  const parent = items.find((x) => x.id === version.parentId)
  const partial = !v.case
  const Container = partial ? 'main' : 'section'
  const exportButton = (
    <button onClick={() => exportEvidence(v, parent)}>
      <Download size={16} />
      {partial ? '导出 Markdown' : '导出研究材料'}
    </button>
  )
  const compare = items.length > 1 && (
    <button
      className="plain blue"
      aria-expanded={panel === 'compare'}
      onClick={() => show(panel === 'compare' ? null : 'compare')}
    >
      <GitCompare size={16} />
      版本对比
      <ChevronDown size={14} />
    </button>
  )
  return (
    <Container
      className={'bl-history' + (partial ? ' hist-partial' : '')}
      aria-label="私人研究"
    >
      <div className="row between hist-bar">
        <div className="row hist-date">
          <Clock size={16} />
          <strong>{v.title}</strong>
          <span>{v.kind}</span>
          <time dateTime={version.createdAt}>{v.date} 保存</time>
        </div>
        <div className="row hist-tools">
          {!partial && (
            <button
              className="plain blue"
              aria-expanded={panel === 'materials'}
              onClick={() => show(panel === 'materials' ? null : 'materials')}
            >
              <Paperclip size={15} />
              材料与缺口
              <ChevronDown size={14} />
            </button>
          )}
          {compare}
        </div>
      </div>
      {partial && (
        <div className="hist-intro">
          <h1>{v.question}</h1>
          <p className="muted">
            这条线索已加入资料库。证据不足，暂时无法给出完整结论。
          </p>
          <div className="row">
            <button className="primary" onClick={supplement}>
              <Plus size={17} />
              补充材料
            </button>
            {exportButton}
          </div>
        </div>
      )}
      {panel === 'compare' && items.length > 1 && (
        <Compare items={items} v={v} go={go} />
      )}
      {(partial || panel === 'materials') && (
        <div className="hist-body">
          {!partial && (
            <div className="row between">
              <small>{v.date} 保存</small>
              <div className="row">
                {exportButton}
                <button className="primary" onClick={supplement}>
                  <Plus size={16} />
                  补充材料
                </button>
              </div>
            </div>
          )}
          <Materials v={v} />
        </div>
      )}
    </Container>
  )
}
