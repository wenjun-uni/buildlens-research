import React, { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import {
  ArrowUpRight,
  Bookmark,
  BookOpen,
  Check,
  ChevronDown,
  CircleAlert,
  ClipboardCopy,
  Download,
  ExternalLink,
  FileText,
  Flag,
  ListChecks,
  NotebookPen,
  Pencil,
  Plus,
  SquareTerminal,
  X,
} from 'lucide-react'
import labels from '../data/labels.zh-CN.json'
import promptTemplate from '../prompts/02-Experiment.md?raw'
import type { Attempt, Case, Claim, DB, Role, Source, Update } from './types'
import { saveFile, copyText, redact } from './utils'
import './detail.css'
import { Mainland } from './Mainland'
import { mainlandMarkdown } from './mainlandModel'

type DetailProps = {
  c: Case
  versionId: string
  db: DB
  update: Update
  notify: (s: string) => void
  editId?: string
  onResearch: () => void
}
type Metric = NonNullable<Case['metric']>
const roles = Object.keys(labels.roles) as Role[]
const decisions: Attempt['decision'][] = ['等反馈', '继续', '改方向', '放弃']
const dimensions = Object.entries(labels.sections)
const groups = [
  ['起点', dimensions.slice(0, 3)],
  ['实现', dimensions.slice(3, 7)],
  ['经营', dimensions.slice(7, 10)],
  ['迁移', dimensions.slice(10)],
] as const
const metricKinds: Record<string, string> = {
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
function metricLabel(m: Metric) {
  return [
    origins[m.attribution],
    metricKinds[m.kind],
    m.amount.toLocaleString('zh-CN', { maximumFractionDigits: 20 }) +
      ' ' +
      m.currency,
  ].join(' · ')
}
function status(claim: Claim, seed: boolean) {
  return !seed && claim.kind === 'analysis'
    ? '草稿分析'
    : labels.kinds[claim.kind]
}
function sourceHref(s: Source) {
  return s.url === 'https://karpathy.bearblog.dev/hacker-tube/'
    ? s.url + '#:~:text=EDIT'
    : s.url
}
function exercise(c: Case, role: Role, codex: boolean, seed: boolean) {
  const task = c.experiments[role]
  const author = seed ? 'BuildLens 编写的练习' : '私人草稿中的练习，待复核'
  const heading = author + ' · 非创作者原始提示词'
  if (!codex)
    return redact(
      [
        heading,
        '',
        c.name +
          ' · ' +
          labels.roles[role] +
          ' · ' +
          task.minutes +
          ' 分钟做小样',
        '动作　' + task.action,
        '产物　' + task.deliverable,
        '验证信号　' + task.signal,
        '若不成立　' + task.ifNot,
      ].join('\n'),
    )
  const [, body, tail] = promptTemplate.split(/\r?\n---\r?\n/)
  const values: Record<string, string> = {
    ...task,
    minutes: String(task.minutes),
    name: c.name,
    roleLabel: labels.roles[role],
    'verdict.text': c.verdict.text,
    constraint: c.constraint,
  }
  const extra = tail
    .split(/\r?\n/)
    .find((line) => line.startsWith('- ' + labels.roles[role] + '　'))
    ?.split('　')[1]
  return redact(
    [
      heading,
      body.trim().replace(/\{([\w.]+)\}/g, (_, key) => values[key]),
      extra,
    ].join('\n\n'),
  )
}

// Treat embedded material as plain text even when the export is viewed in a Markdown reader.
function md(s: string) {
  return redact(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/([\\`_*\[\]#~|!])/g, '\\$1')
    .replace(/[\r\n]+/g, '  \n')
}
export function markdown(
  c: Case,
  versionId: string,
  attempts: Attempt[],
): string {
  const seed = versionId.startsWith('seed/')
  const refs = (ids: string[]) =>
    ids.length ? ' [' + ids.join('、') + ']' : ''
  const line = (claim: Claim) =>
    md(claim.text) + '  \n' + status(claim, seed) + refs(claim.refs)
  const m = c.metric
  const rows = [
    '# ' + md(c.name) + '｜' + md(c.question),
    [
      seed ? '编辑精选' : '私人 AI 草稿，待复核',
      md(c.by),
      md(c.category),
      c.checkedAt + ' 核对',
      '版本 ' + md(versionId),
    ].join(' · '),
    '## 这条说法站得住吗',
    line(c.verdict),
    m
      ? [metricLabel(m), md(m.period), md(m.limit) + refs(m.refs)].join('  \n')
      : '商业收入未披露',
    '## 你需要具备什么',
    md(c.constraint),
  ]
  for (const [group, items] of groups) {
    rows.push('## ' + group)
    for (const [key, label] of items)
      rows.push('### ' + label, line(c.sections[key]))
  }
  rows.push('## 回到原文')
  for (const s of c.sources)
    rows.push(
      '- [' +
        s.id +
        ' · ' +
        md(s.name) +
        '](<' +
        new URL(s.url).href +
        '>)　' +
        md(s.at),
    )
  rows.push(
    '## 自己试一次',
    seed
      ? '以下练习由 BuildLens 编写，非创作者原始提示词。'
      : '以下练习来自私人草稿，待复核。',
  )
  for (const role of roles) {
    const t = c.experiments[role]
    rows.push(
      '### ' + labels.roles[role] + ' · ' + t.minutes + ' 分钟做小样',
      [
        '- 动作　' + md(t.action),
        '- 产物　' + md(t.deliverable),
        '- 验证信号　' + md(t.signal),
        '- 若不成立　' + md(t.ifNot),
      ].join('\n'),
    )
  }
  rows.push(...mainlandMarkdown(c, versionId, md))
  const mine = attempts.filter((a) => a.versionId === versionId)
  if (mine.length) {
    rows.push('## 我的实验记录')
    for (const a of mine)
      rows.push(
        '### ' + labels.roles[a.role] + ' · ' + a.updatedAt,
        [
          '- 产物　' + (md(a.artifact) || '草稿，尚无产物'),
          '- 实际结果　' + (md(a.observation) || '待补充'),
          '- 下一步　' + a.decision,
        ].join('\n'),
      )
  }
  return redact(rows.join('\n\n') + '\n')
}

function Dialog({
  title,
  onClose,
  children,
}: {
  title: string
  onClose: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const node = ref.current!
    const trigger = document.activeElement as HTMLElement | null
    node.showModal()
    return () => {
      node.close()
      trigger?.focus({ preventScroll: true })
    }
  }, [])
  return (
    <dialog
      ref={ref}
      aria-labelledby="bl-modal-title"
      className="bl-modal"
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="bl-dialog-inner">
        <div className="bl-between">
          <h2 id="bl-modal-title">{title}</h2>
          <button
            className="plain bl-close"
            aria-label="关闭"
            onClick={onClose}
          >
            <X size={21} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}

type SourcePanel = { mode: 'source'; source: Source; claim: string }
type Popup =
  | SourcePanel
  | { mode: 'copy'; codex: boolean }
  | { mode: 'record'; attempt?: Attempt }
  | { mode: 'export' }
function SourceInfo({
  panel,
  c,
  db,
  versionId,
  update,
}: Pick<DetailProps, 'c' | 'db' | 'versionId' | 'update'> & {
  panel: SourcePanel
}) {
  const s = panel.source
  const [reason, setReason] = useState('原文失效')
  const flags = db.corrections.filter(
    (f) => f.versionId === versionId && f.sourceId === s.id,
  )
  const marked = flags.some((f) => f.reason === reason)
  function flag() {
    if (marked) return
    const record = {
      id: crypto.randomUUID(),
      versionId,
      sourceId: s.id,
      reason,
      createdAt: new Date().toISOString(),
    }
    update((d) => {
      d.corrections.push(record)
    })
  }
  return (
    <>
      <div className="bl-source-heading">
        <strong>{s.name}</strong>
        <div className="bl-meta">
          {new URL(s.url).host} · 资料核对日 {c.checkedAt}
        </div>
      </div>
      <div className="bl-locator">
        <b>原文定位</b>
        <p>{s.at}</p>
      </div>
      <h3>引用这条来源的判断</h3>
      <p>{panel.claim}</p>
      {!versionId.startsWith('seed/') && (
        <p className="bl-warning">草稿引用，仍需检查原文能否支持判断。</p>
      )}
      <a
        className="bl-open"
        target="_blank"
        rel="noreferrer noopener"
        href={sourceHref(s)}
      >
        打开原文 <ExternalLink size={16} />
      </a>
      <div className="bl-flag">
        <h3>
          <Flag size={16} /> 我的勘误
        </h3>
        <p className="bl-meta">只记在你的资料中，不会发给网站或作者。</p>
        <div className="row">
          <select
            aria-label="勘误原因"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          >
            {['原文失效', '数字有误', '已有新版本'].map((opt) => (
              <option key={opt}>{opt}</option>
            ))}
          </select>
          <button onClick={flag} disabled={marked}>
            {marked ? '已记录' : '记录勘误'}
          </button>
        </div>
        <div role="status">
          {flags.length > 0 && (
            <p>已标记 {flags.map((f) => f.reason).join('、')}</p>
          )}
        </div>
      </div>
    </>
  )
}

function Instructions({
  initial,
  codex,
  notify,
  close,
}: {
  initial: string
  codex: boolean
  notify: DetailProps['notify']
  close: () => void
}) {
  const [value, setValue] = useState(initial)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function copy() {
    if (!value.trim() || busy) return
    setBusy(true)
    try {
      await copyText(value, (message) => {
        if (message.startsWith('已复制')) {
          notify(message)
          close()
        } else setError(message)
      })
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <p className="bl-meta">
        复制前可改写，请检查是否包含私人材料。内容只复制到剪贴板。
      </p>
      <textarea
        aria-label="编辑练习内容"
        className="bl-prompt"
        rows={codex ? 12 : 8}
        value={value}
        onChange={(e) => setValue(e.target.value)}
      />
      {error && (
        <p className="bl-warning" role="alert">
          {error}
        </p>
      )}
      <div className="bl-actions">
        <button onClick={close}>取消</button>
        <button
          className="primary"
          disabled={busy || !value.trim()}
          onClick={copy}
        >
          <ClipboardCopy size={16} />
          {codex ? '复制 Codex 指令' : '复制练习说明'}
        </button>
      </div>
    </>
  )
}

function RecordForm({
  db,
  c,
  versionId,
  update,
  notify,
  attempt,
  close,
}: Pick<DetailProps, 'db' | 'c' | 'versionId' | 'update' | 'notify'> & {
  attempt?: Attempt
  close: () => void
}) {
  const role = attempt?.role ?? db.role
  const [artifact, setArtifact] = useState(attempt?.artifact ?? '')
  const [observation, setObservation] = useState(attempt?.observation ?? '')
  const [decision, setDecision] = useState<Attempt['decision']>(
    attempt?.decision ?? '等反馈',
  )
  const ready = !!artifact.trim()
  const saving = useRef(false)
  function save(e: React.FormEvent) {
    e.preventDefault()
    if (saving.current || (!ready && !observation.trim())) return
    saving.current = true
    const next: Attempt = {
      id: attempt?.id ?? crypto.randomUUID(),
      versionId,
      role,
      artifact: artifact.trim(),
      observation: observation.trim(),
      decision,
      updatedAt: new Date().toISOString(),
    }
    update((d) => {
      const idx = d.attempts.findIndex((a) => a.id === next.id)
      if (idx < 0) d.attempts.push(next)
      else d.attempts[idx] = next
    })
    close()
    notify(
      ready
        ? '已保存到我的资料 · 实验记录'
        : '已保存草稿，补充产物后再记录结果',
    )
  }
  return (
    <form onSubmit={save}>
      <p className="bl-meta">
        {c.name} · {labels.roles[role]}
      </p>
      <label>
        产物说明
        <textarea
          rows={3}
          maxLength={5000}
          value={artifact}
          onChange={(e) => setArtifact(e.target.value)}
          placeholder={'例如，' + c.experiments[role].deliverable}
        />
      </label>
      <label>
        实际结果
        <textarea
          rows={3}
          maxLength={5000}
          value={observation}
          onChange={(e) => setObservation(e.target.value)}
          placeholder="可留空。只记录已经观察到的反馈。"
        />
      </label>
      <label>
        下一步
        <select
          value={decision}
          onChange={(e) => setDecision(e.target.value as Attempt['decision'])}
        >
          {decisions.map((d) => (
            <option key={d}>{d}</option>
          ))}
        </select>
      </label>
      <p className="bl-meta" role="status">
        {ready ? '记录会保留当前案例版本。' : '缺少产物说明时只保存为草稿。'}
      </p>
      <div className="bl-actions">
        <button type="button" onClick={close}>
          取消
        </button>
        <button
          disabled={!ready && !observation.trim()}
          type="submit"
          className="primary"
        >
          {ready ? '保存记录' : '保存草稿'}
        </button>
      </div>
    </form>
  )
}

function Practice({
  db,
  update,
  c,
  versionId,
  open,
}: Pick<DetailProps, 'db' | 'update' | 'c' | 'versionId'> & {
  open: (panel: Popup) => void
}) {
  const role = db.role
  const t = c.experiments[role]
  const later =
    role === 'founder' ||
    /第二天|次日|后续|隔日|同事|接手人|征得同意/.test(t.signal)
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([])
  const attempts = db.attempts
    .filter((a) => a.versionId === versionId)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  function selectRole(idx: number) {
    const next = roles[idx]
    if (role !== next)
      update((d) => {
        d.role = next
      })
    tabRefs.current[idx]?.focus()
  }
  return (
    <section className="bl-practice">
      <div className="bl-between">
        <h2>自己试一次</h2>
        <span className="bl-meta">{t.minutes} 分钟做小样</span>
      </div>
      <div role="tablist" aria-label="实践目标" className="bl-tabs">
        {roles.map((r, i) => (
          <button
            ref={(el) => {
              tabRefs.current[i] = el
            }}
            id={'bl-tab-' + r}
            key={r}
            role="tab"
            aria-selected={role === r}
            onClick={() => selectRole(i)}
            tabIndex={role === r ? 0 : -1}
            aria-controls="bl-task"
            onKeyDown={(e) => {
              const keys: Record<string, number> = {
                ArrowRight: (i + 1) % roles.length,
                ArrowLeft: (i + roles.length - 1) % roles.length,
                Home: 0,
                End: roles.length - 1,
              }
              if (Object.hasOwn(keys, e.key)) {
                e.preventDefault()
                selectRole(keys[e.key])
              }
            }}
          >
            {labels.roles[r]}
          </button>
        ))}
      </div>
      <div
        role="tabpanel"
        id="bl-task"
        aria-labelledby={'bl-tab-' + role}
        tabIndex={0}
      >
        <p className="bl-action">{t.action}</p>
        <dl className="bl-steps">
          <dt>
            <ListChecks size={17} />
            留下产物
          </dt>
          <dd>{t.deliverable}</dd>
          <dt>
            <Check size={17} />
            {later ? '稍后验证' : '验证信号'}
          </dt>
          <dd>{t.signal}</dd>
          <dt>
            <CircleAlert size={16} />
            若不成立
          </dt>
          <dd>{t.ifNot}</dd>
        </dl>
        <div className="bl-between bl-task-actions">
          <div className="row">
            <button onClick={() => open({ mode: 'copy', codex: false })}>
              <FileText size={16} />
              练习说明
            </button>
            <button onClick={() => open({ mode: 'copy', codex: true })}>
              <SquareTerminal size={16} />
              Codex 指令
            </button>
          </div>
          <button className="primary" onClick={() => open({ mode: 'record' })}>
            <NotebookPen size={17} />
            记录结果
          </button>
        </div>
        <div className="bl-meta">
          {versionId.startsWith('seed/')
            ? '练习由 BuildLens 编写'
            : '练习来自私人草稿，待复核'}{' '}
          · 复制前可编辑，非创作者原始提示词
        </div>
      </div>
      {attempts.length > 0 && (
        <div className="bl-log">
          <h3>此版本的实验记录</h3>
          {attempts.map((a) => (
            <div className="bl-entry" key={a.id}>
              <div className="bl-between">
                <div className="bl-meta">
                  {a.updatedAt.slice(0, 10)} · {labels.roles[a.role]} ·{' '}
                  {a.artifact ? a.decision : '草稿'}
                </div>
                <button
                  className="plain"
                  onClick={() => open({ mode: 'record', attempt: a })}
                >
                  <Pencil size={15} />
                  编辑
                </button>
              </div>
              <div>{a.artifact || '未填写产物'}</div>
              <p>{a.observation || '待补充实际结果'}</p>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

export function Detail({
  c,
  versionId,
  db,
  update,
  notify,
  editId,
  onResearch,
}: DetailProps) {
  const seed = versionId.startsWith('seed/')
  const m = c.metric
  const attempts = db.attempts.filter((a) => a.versionId === versionId)
  const [popup, open] = useState<Popup | null>(() => {
    const attempt = attempts.find((a) => a.id === editId)
    return attempt ? { mode: 'record', attempt } : null
  })
  const [expanded, setExpanded] = useState(false)
  const close = () => open(null)
  const saved = db.bookmarks.some((b) => b.targetId === versionId)
  const flagged = (id: string) =>
    db.corrections.some((f) => f.versionId === versionId && f.sourceId === id)
  const origin = db.versions.find((v) => v.id === versionId)
  const peers = db.versions
    .filter((v) => v.researchId === origin?.researchId)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  function bookmark() {
    update((d) => {
      if (saved)
        d.bookmarks = d.bookmarks.filter((b) => b.targetId !== versionId)
      else
        d.bookmarks.push({
          targetId: versionId,
          createdAt: new Date().toISOString(),
        })
    })
    notify(saved ? '已取消收藏' : '已收藏到我的资料')
  }
  function citations(ids: string[], text: string, compact = false) {
    return ids.map((id) => {
      const source = c.sources.find((s) => s.id === id)!
      return (
        <button
          key={id}
          className={'bl-ref' + (compact ? ' compact' : '')}
          aria-label={'查看来源 ' + id + ' · ' + source.name}
          onClick={() => open({ mode: 'source', source, claim: text })}
        >
          <span>{id}</span>
          {!compact && source.name}
          {flagged(id) && <Flag size={13} aria-label="有我的勘误" />}
        </button>
      )
    })
  }
  const money = m ? [metricLabel(m), m.period, m.limit].join(' · ') : ''
  function attachedClaim(id: string) {
    if (c.verdict.refs.includes(id)) return c.verdict.text
    if (m?.refs.includes(id)) return money
    return (
      Object.values(c.sections).find((v) => v.refs.includes(id))?.text ??
      '此条仅列为补充材料。'
    )
  }
  function exportMarkdown() {
    saveFile('BuildLens-' + c.slug + '.md', markdown(c, versionId, attempts))
    close()
  }
  return (
    <main className="bl-detail">
      <article className="bl-story">
        <div className="bl-summary">
          {seed && (
            <img
              className="st-detail-art"
              alt=""
              src={
                '/art/' + (c.slug === 'fly-pieter' ? 'sky' : c.slug) + '.svg'
              }
            />
          )}
          <div className="bl-between">
            <div className="bl-byline">
              <strong>{c.name}</strong>
              <span>{c.by}</span>
            </div>
            <button
              onClick={bookmark}
              className="bl-bookmark"
              aria-pressed={saved}
            >
              <Bookmark size={16} fill={saved ? 'currentColor' : 'none'} />
              {saved ? '已收藏' : '收藏'}
            </button>
          </div>
          <div className="bl-meta">
            {seed ? '编辑精选' : '私人 AI 草稿，待复核'} · {c.checkedAt} 核对 ·
            V{seed ? 1 : peers.findIndex((v) => v.id === versionId) + 1}
          </div>
          <h1>{c.question}</h1>
          <section className="bl-answer">
            <div className="bl-between">
              <h2>这条说法站得住吗</h2>
              <span className="bl-kind">{status(c.verdict, seed)}</span>
            </div>
            <p>{c.verdict.text}</p>
            {c.verdict.refs.length > 0 && (
              <div className="bl-refs">
                {citations(c.verdict.refs, c.verdict.text)}
              </div>
            )}
            {m ? (
              <div className="bl-money">
                <div className="bl-refs">
                  <strong>{metricLabel(m)}</strong>
                  {citations(m.refs, money, true)}
                </div>
                <p>{m.period}</p>
                <p>{m.limit}</p>
                {versionId === 'seed/genaipi/1' && (
                  <p>外包报价和周末搭建支出范围不同，不能相减算利润。</p>
                )}
              </div>
            ) : (
              <div className="bl-no-data">商业收入未披露</div>
            )}
          </section>
          <section className="bl-constraint">
            <h2>你需要具备什么</h2>
            <p>{c.constraint}</p>
          </section>
        </div>
        <Practice
          db={db}
          c={c}
          versionId={versionId}
          open={open}
          update={update}
        />
        <Mainland c={c} versionId={versionId} role={db.role} />
        <div className="bl-breakdown">
          <button
            className="bl-disclose"
            aria-label={expanded ? '收起完整拆解' : '展开完整拆解'}
            aria-expanded={expanded}
            aria-controls="bl-sections"
            onClick={() => setExpanded((v) => !v)}
          >
            <BookOpen size={19} />
            {expanded ? '收起完整拆解' : '展开完整拆解'}
            <span className="bl-meta">4 组 · {dimensions.length} 项</span>
            <ChevronDown size={19} />
          </button>
          <div hidden={!expanded} id="bl-sections">
            {groups.map(([title, items], i) => (
              <section className="bl-group" key={title}>
                <h2>
                  <span>0{i + 1}</span>
                  {title}
                </h2>
                {items.map(([key, name]) => {
                  const claim = c.sections[key]
                  return (
                    <div className="bl-claim" key={key}>
                      <div className="bl-refs">
                        <h3>{name}</h3>
                        <span className={'bl-kind ' + claim.kind}>
                          {status(claim, seed)}
                        </span>
                        {citations(claim.refs, claim.text, true)}
                      </div>
                      <p>{claim.text}</p>
                    </div>
                  )
                })}
              </section>
            ))}
          </div>
        </div>
      </article>
      <aside className="bl-rail">
        <div className="bl-references">
          <h2>
            回到原文 <span className="bl-meta">{c.sources.length} 条来源</span>
          </h2>
          {c.sources.map((s) => (
            <div className="bl-source" key={s.id}>
              <button
                className="bl-source-card plain"
                onClick={() =>
                  open({
                    mode: 'source',
                    source: s,
                    claim: attachedClaim(s.id),
                  })
                }
              >
                <span className="bl-letter">{s.id}</span>
                <span>{s.name}</span>
                {flagged(s.id) && <Flag size={14} aria-label="有我的勘误" />}
              </button>
              <p>{s.at}</p>
              <a
                href={sourceHref(s)}
                target="_blank"
                rel="noreferrer noopener"
                aria-label={'打开原文 · ' + s.name}
              >
                {new URL(s.url).host} <ArrowUpRight size={15} />
              </a>
            </div>
          ))}
          <p className="bl-meta">
            同一说法的多次转述只算一份依据。点击来源标题可标记勘误。
          </p>
        </div>
        <div className="bl-more">
          <button onClick={onResearch}>
            <Plus size={17} />
            补充材料
          </button>
          <button onClick={() => open({ mode: 'export' })}>
            <Download size={17} />
            导出 Markdown
          </button>
        </div>
      </aside>
      {popup?.mode === 'source' && (
        <Dialog title={'来源 ' + popup.source.id} onClose={close}>
          <SourceInfo
            panel={popup}
            db={db}
            c={c}
            update={update}
            versionId={versionId}
          />
        </Dialog>
      )}
      {popup?.mode === 'copy' && (
        <Dialog
          title={popup.codex ? '编辑 Codex 指令' : '编辑练习说明'}
          onClose={close}
        >
          <Instructions
            initial={exercise(c, db.role, popup.codex, seed)}
            codex={popup.codex}
            notify={notify}
            close={close}
          />
        </Dialog>
      )}
      {popup?.mode === 'record' && (
        <Dialog
          title={popup.attempt ? '编辑实验记录' : '记录结果'}
          onClose={close}
        >
          <RecordForm
            db={db}
            c={c}
            versionId={versionId}
            attempt={popup.attempt}
            notify={notify}
            close={close}
            update={update}
          />
        </Dialog>
      )}
      {popup?.mode === 'export' && (
        <Dialog title="导出 Markdown" onClose={close}>
          <p>
            文件包含《{c.name}》当前版本的拆解、来源、练习与 {attempts.length}{' '}
            条实验记录。请先检查是否包含私人材料。
          </p>
          <div className="bl-actions">
            <button onClick={close}>取消</button>
            <button className="primary" onClick={exportMarkdown}>
              <Download size={16} />
              确认导出
            </button>
          </div>
        </Dialog>
      )}
    </main>
  )
}
