import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
} from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  ChevronRight,
  ClipboardList,
  Clock3,
  Code2,
  Columns3,
  FilePenLine,
  FlaskConical,
  Layers,
  ListChecks,
  MessageSquareText,
  MousePointer2,
  NotebookPen,
  PackageOpen,
  Shuffle,
  Target,
  X,
} from 'lucide-react'
import labels from '../data/labels.zh-CN.json'
import { pathOf, seedId, seeds } from './model'
import { containsKey, dateLabel, now, uid } from './utils'
import type { Attempt, Case, DB, Role, Update } from './types'
import './lab.css'

type Props = {
  db: DB
  update: Update
  go: (path: string, edit?: string) => void
  notify: (message: string) => void
  initialId?: string
}
type Project = { id: string; c: Case; version: number }
type Session = { project: Project; role: Role; entry?: Attempt }

const roles = [
  ['nocode', MousePointer2],
  ['developer', Code2],
  ['founder', Target],
] as const
const decisions: Attempt['decision'][] = ['等反馈', '继续', '改方向', '放弃']
const stages = [
  ['待补产物', FilePenLine, '先记下过程，做出小样后补上产物。'],
  ['待补结果', MessageSquareText, '有了小样，再记录观察到的反应。'],
  ['已记结果', ListChecks, '根据实际反馈，决定下一步。'],
] as const
const stageOf = (a: Attempt) =>
  !a.artifact.trim() ? 0 : !a.observation.trim() ? 1 : 2

// Keep old versions available. An experiment always stays on its original report.
function projects(db: DB): Project[] {
  const all: Project[] = seeds.map((c) => ({ c, id: seedId(c), version: 1 }))
  const counts = new Map<string, number>()
  const privateReports: Project[] = []
  for (const v of [...db.versions].sort((a, b) =>
    a.createdAt.localeCompare(b.createdAt),
  )) {
    const version = (counts.get(v.researchId) ?? 0) + 1
    counts.set(v.researchId, version)
    if (v.case) privateReports.push({ id: v.id, c: v.case, version })
  }
  return privateReports.reverse().concat(all)
}

function ProjectArt({ project }: { project: Project }) {
  return project.id.startsWith('seed/') ? (
    <img className="lab-art" src={'/art/' + project.c.slug + '.svg'} alt="" />
  ) : (
    <span className="lab-art lab-paper">
      <NotebookPen aria-hidden size={23} />
    </span>
  )
}

function Guide({ project, role }: Session) {
  const task = project.c.experiments[role]
  const later =
    role === 'founder' ||
    /第二天|次日|后续|隔日|同事|接手人|征得同意/.test(task.signal)
  return (
    <div className="lab-guide">
      <div className="lab-meta">
        <Clock3 size={15} />
        {task.minutes} 分钟做小样
      </div>
      <h2>{task.deliverable}</h2>
      <p>{task.action}</p>
      <div className="lab-signals">
        <div>
          <b>
            <Target size={16} />
            {later ? '稍后验证' : '验证信号'}
          </b>
          {task.signal}
        </div>
        <div>
          <b>
            <Shuffle size={16} />
            若不成立
          </b>
          {task.ifNot}
        </div>
      </div>
      <small>
        {project.id.startsWith('seed/')
          ? '练习由 BuildLens 编写'
          : '私人草稿中的练习，待复核'}
      </small>
    </div>
  )
}

function Workbook({
  session,
  db,
  update,
  close,
  saved,
}: Pick<Props, 'db' | 'update'> & {
  session: Session
  close: () => void
  saved: (a: Attempt) => void
}) {
  const { project, role, entry } = session
  const ref = useRef<HTMLDialogElement>(null)
  const submitted = useRef(false)
  const [artifact, setArtifact] = useState(entry?.artifact ?? '')
  const [observation, setObservation] = useState(entry?.observation ?? '')
  const [decision, setDecision] = useState(entry?.decision ?? '等反馈')
  const [expanded, setExpanded] = useState(false)
  const dirty =
    artifact !== (entry?.artifact ?? '') ||
    observation !== (entry?.observation ?? '') ||
    decision !== (entry?.decision ?? '等反馈')
  const ready = !!artifact.trim()
  const missing =
    !project.id.startsWith('seed/') &&
    !db.versions.some((v) => v.id === project.id && v.case)
  const stale =
    entry &&
    !db.attempts.some(
      (a) => a.id === entry.id && a.updatedAt === entry.updatedAt,
    )
  const issue = missing
    ? '这份报告已被移除，请先复制需要保留的文字。'
    : stale
      ? '这条记录已在别处修改或移除，请复制新内容后重新打开。'
      : containsKey(artifact) || containsKey(observation)
        ? '请移除记录中的密钥。'
        : ''
  useLayoutEffect(() => {
    const dialog = ref.current!
    const opener = document.activeElement as HTMLElement | null
    dialog.showModal()
    return () => {
      dialog.close()
      opener?.focus({ preventScroll: true })
    }
  }, [])
  useEffect(() => {
    if (!dirty) return
    function warn(e: BeforeUnloadEvent) {
      e.preventDefault()
      e.returnValue = true
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])
  function cancel() {
    if (!dirty || confirm('放弃尚未保存的内容？')) close()
  }
  function submit(e: FormEvent) {
    e.preventDefault()
    if (submitted.current || issue || !dirty || (!ready && !observation.trim()))
      return
    const next: Attempt = {
      id: entry?.id ?? uid(),
      versionId: project.id,
      role,
      artifact: artifact.trim(),
      observation: observation.trim(),
      decision,
      updatedAt: now(),
    }
    submitted.current = true
    update((d) => {
      if (!entry) d.attempts.push(next)
      else d.attempts = d.attempts.map((a) => (a.id === entry.id ? next : a))
    })
    saved(next)
  }
  return (
    <dialog
      className="lab-workbook"
      ref={ref}
      aria-labelledby="lab-editor-title"
      onCancel={(e) => {
        e.preventDefault()
        cancel()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) cancel()
      }}
    >
      <div className="lab-bar lab-heading">
        <h2 id="lab-editor-title">{entry ? '编辑记录' : '开始实验'}</h2>
        <button className="lab-flat" onClick={cancel} aria-label="关闭">
          <X size={20} />
        </button>
      </div>
      <div className="lab-book">
        <div className="lab-reference" data-expanded={expanded}>
          <div className="lab-project">
            <ProjectArt project={project} />
            <div>
              <b>
                {project.c.name} · V{project.version}
              </b>
              <small>{labels.roles[role]}</small>
            </div>
          </div>
          <button
            type="button"
            className="lab-flat lab-show-guide"
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? '收起实验说明' : '展开实验说明'}{' '}
            <ChevronRight size={15} />
          </button>
          <Guide {...session} />
        </div>
        <form onSubmit={submit}>
          <label>
            产物说明
            <textarea
              maxLength={Math.max(5000, entry?.artifact.length ?? 0)}
              rows={3}
              value={artifact}
              onChange={(e) => setArtifact(e.target.value)}
              placeholder="你做出了什么？可写下内容或放上链接。"
            />
          </label>
          <label>
            实际结果
            <textarea
              maxLength={Math.max(5000, entry?.observation.length ?? 0)}
              rows={3}
              value={observation}
              onChange={(e) => setObservation(e.target.value)}
              placeholder="观察到哪些反馈？暂时没有可以留空。"
            />
          </label>
          <div role="group" aria-label="下一步">
            下一步
            <div className="lab-decisions">
              {decisions.map((d) => (
                <button
                  type="button"
                  aria-pressed={decision === d}
                  key={d}
                  onClick={() => setDecision(d)}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>
          {issue ? (
            <small className="lab-error" role="alert">
              {issue}
            </small>
          ) : (
            <small role="status">
              {!ready
                ? '只写实际结果时，会先保存为草稿。'
                : !observation.trim()
                  ? '可以保存产物，稍后再补结果。'
                  : '记录会保留这份报告的当前版本。'}
            </small>
          )}
          <div className="lab-actions">
            <button type="button" className="lab-flat" onClick={cancel}>
              取消
            </button>
            <button
              className="lab-cta"
              type="submit"
              disabled={!dirty || !!issue || (!ready && !observation.trim())}
            >
              {ready ? '保存记录' : '保存草稿'}
              <ArrowRight size={17} />
            </button>
          </div>
        </form>
      </div>
    </dialog>
  )
}

export function Lab({ db, update, go, notify, initialId }: Props) {
  const options = projects(db)
  const byId = new Map(options.map((p) => [p.id, p]))
  const [selection, select] = useState(initialId ?? options[0].id)
  const active = (selection && byId.get(selection)) || options[0]
  const [session, setSession] = useState<Session | null>(null)
  const [board, showBoard] = useState(false)
  const [last, setLast] = useState('')
  const selected = useRef<HTMLButtonElement>(null)
  const top = useRef<HTMLHeadingElement>(null)
  const { role } = db
  const entries = [...db.attempts].sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt),
  )
  const recent = entries.find(
    (a) => a.versionId === active.id && a.role === role,
  )
  const focus = { project: active, role }
  useLayoutEffect(() => {
    // Keep selection visible inside the scrollable project strip, without moving the page.
    const item = selected.current
    if (!item) return
    const list = item.parentElement!
    const x = item.offsetLeft - (list.clientWidth - item.offsetWidth) / 2
    const y = item.offsetTop - (list.clientHeight - item.offsetHeight) / 2
    list.scrollTo(x, y)
  }, [active.id, board])
  function switchView(next: boolean) {
    showBoard(next)
    requestAnimationFrame(() => top.current?.focus({ preventScroll: true }))
  }
  function edit(entry: Attempt) {
    const project = byId.get(entry.versionId)
    if (project) setSession({ project, role: entry.role, entry })
  }
  function saved(next: Attempt) {
    setSession(null)
    setLast(next.id)
    showBoard(true)
    notify(
      next.artifact
        ? '已记录实验，也可在我的资料中查看'
        : '草稿已记录，做出小样后再补产物',
    )
    requestAnimationFrame(() =>
      document.getElementById('lab-edit-' + next.id)?.focus(),
    )
  }
  return (
    <main className="lab">
      <div className="lab-bar lab-title">
        <h1 ref={top} tabIndex={-1}>
          实验室
        </h1>
        <div className="lab-views" role="group" aria-label="实验室视图">
          <button aria-pressed={!board} onClick={() => showBoard(false)}>
            <Layers size={16} />
            挑选实验
          </button>
          <button aria-pressed={board} onClick={() => showBoard(true)}>
            <Columns3 size={16} />
            进度看板
            <span>{entries.length}</span>
          </button>
        </div>
      </div>
      {board ? (
        <>
          <div className="lab-bar lab-sub">
            <h2>我的实验记录</h2>
            <button className="lab-cta" onClick={() => switchView(false)}>
              挑一个实验 <ArrowRight size={16} />
            </button>
          </div>
          <div className="lab-board">
            {stages.map(([label, Icon, hint], i) => {
              const group = entries.filter((a) => stageOf(a) === i)
              return (
                <section key={label}>
                  <h3>
                    <Icon size={18} />
                    {label}
                    <span>{group.length}</span>
                  </h3>
                  {!group.length && <p>{hint}</p>}
                  {group.map((a) => {
                    const p = byId.get(a.versionId)!
                    return (
                      <article
                        key={a.id}
                        className={last === a.id ? 'lab-latest' : ''}
                      >
                        <button
                          className="lab-project lab-flat"
                          onClick={() => go(pathOf(p.id))}
                        >
                          <ProjectArt project={p} />
                          <span>
                            <b>
                              {p.c.name} <ArrowUpRight size={14} />
                            </b>
                            <small>
                              {labels.roles[a.role]} · V{p.version}
                            </small>
                          </span>
                        </button>
                        {a.artifact.trim() && (
                          <p>
                            <b>产物</b>
                            {a.artifact}
                          </p>
                        )}
                        {a.observation.trim() && (
                          <p>
                            <b>结果</b>
                            {a.observation}
                          </p>
                        )}
                        <small>{dateLabel(a.updatedAt)}</small>
                        <div className="lab-bar">
                          <b>{i ? a.decision : '草稿'}</b>
                          <button
                            id={'lab-edit-' + a.id}
                            onClick={() => edit(a)}
                            className="lab-flat"
                          >
                            <FilePenLine size={15} />
                            编辑记录
                          </button>
                        </div>
                      </article>
                    )
                  })}
                </section>
              )
            })}
          </div>
        </>
      ) : (
        <>
          <div className="lab-bar lab-sub">
            <div className="lab-goals" role="group" aria-label="实验目标">
              {roles.map(([key, Icon]) => (
                <button
                  aria-pressed={role === key}
                  key={key}
                  onClick={() => {
                    if (role !== key)
                      update((d) => {
                        d.role = key
                      })
                  }}
                >
                  <Icon size={16} />
                  {labels.roles[key]}
                </button>
              ))}
            </div>
            <button
              className="lab-flat lab-random"
              onClick={() => {
                const rest = options.filter((p) => p.id !== active.id)
                select(rest[Math.floor(Math.random() * rest.length)].id)
              }}
            >
              <Shuffle size={16} />
              随机挑一个
            </button>
          </div>
          <div className="lab-bench">
            <div className="lab-choices" role="group" aria-label="选择项目">
              {options.map((p) => (
                <button
                  className="lab-project"
                  key={p.id}
                  aria-pressed={active.id === p.id}
                  ref={active.id === p.id ? selected : null}
                  onClick={() => select(p.id)}
                >
                  <ProjectArt project={p} />
                  <span>
                    <b>{p.c.name}</b>
                    <small>
                      {p.id.startsWith('seed/')
                        ? p.c.category
                        : '私人草稿 · V' + p.version}
                    </small>
                  </span>
                  <ChevronRight size={15} />
                </button>
              ))}
            </div>
            <section className="lab-plan" aria-label="实验计划">
              <div className="lab-banner" aria-live="polite">
                <ProjectArt project={active} />
                <div>
                  <div>
                    <FlaskConical size={16} />
                    {labels.roles[role]} · V{active.version}
                  </div>
                  <button
                    onClick={() => go(pathOf(active.id))}
                    className="lab-flat"
                  >
                    {active.c.name}
                    <ArrowUpRight size={19} />
                  </button>
                </div>
              </div>
              <Guide {...focus} />
              <div className="lab-bar lab-foot">
                {recent ? (
                  <button className="lab-flat" onClick={() => edit(recent)}>
                    <ClipboardList size={16} />
                    编辑最近记录 · {stages[stageOf(recent)][0]}
                  </button>
                ) : (
                  <button
                    className="lab-flat"
                    onClick={() => go(pathOf(active.id))}
                  >
                    <PackageOpen size={17} />
                    查看项目拆解
                  </button>
                )}
                <button className="lab-cta" onClick={() => setSession(focus)}>
                  开始实验
                  <ArrowRight size={17} />
                </button>
              </div>
            </section>
          </div>
        </>
      )}
      {session && (
        <Workbook
          session={session}
          db={db}
          update={update}
          close={() => setSession(null)}
          saved={saved}
        />
      )}
    </main>
  )
}
