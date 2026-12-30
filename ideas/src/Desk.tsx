import { useMemo, useState, type Dispatch, type SetStateAction } from 'react'
import {
  ArrowRight,
  ArrowLeft,
  ArrowUpRight,
  Plus,
  X,
  Check,
  ScanSearch,
  Trash2,
  Copy,
  Download,
  ClipboardList,
  NotebookPen,
  RefreshCw,
  BookOpenCheck,
  Target,
  TriangleAlert,
  UserRound,
  FlaskConical,
} from 'lucide-react'
import type { StudioProps, Book, Inputs, RefItem } from './ideasModel'
import { recordSchema, unsafeText } from './ideasModel'
import {
  manual,
  mix,
  score,
  exportPlan,
  starters,
  type Entry,
  draftInput,
} from './radar'
import { saveFile, dateLabel, copyText } from './utils'
import { Analysis } from './Analysis'
import { Voice } from './Voice'
import { preview } from './Workspace'
const how = {
  manual: '本机验证模板',
  qwen: '千问辅助分析',
  external: '外部 AI 草稿',
}
type Props = StudioProps & {
  online: boolean
  settings: () => void
  text: Inputs
  change: (v: Inputs) => void
  picked: RefItem[]
  choose: (refs: RefItem[]) => void
  catalog: Entry[]
  loaded: boolean
  past?: Book
  restore: (v?: Book) => void
}
export function Desk({
  db,
  update,
  go,
  notify,
  online,
  settings,
  text,
  change,
  picked,
  choose,
  catalog,
  loaded,
  past,
  restore,
}: Props) {
  const [warn, say] = useState(''),
    [note, memo] = useState(past?.result || '')
  const books = db.books || []
  const result = past ? books.find((b) => b.id === past.id) || past : undefined
  const textOk = text.pain.trim() && !unsafeText(JSON.stringify(text))
  const query = text.pain + ' ' + text.who
  const linked = useMemo(
    () =>
      picked.map(
        (ref) =>
          score(
            catalog.filter((e) => e.url === ref.url),
            query,
          )[0]?.hits || [],
      ),
    [picked, query, catalog],
  )
  function match() {
    if (!textOk) return
    const refs = mix(catalog, query, [])
    choose(refs)
    say(
      refs.length
        ? ''
        : '没有足够相关的关键词。补充行业、任务或人群，或者自己选一条参考。',
    )
  }
  function pickBook(b: Book) {
    restore(b)
    memo(b.result)
    window.scrollTo(0, 0)
  }
  function save(book: Book) {
    const validated = recordSchema.safeParse(book)
    if (!validated.success || unsafeText(JSON.stringify(book))) {
      notify('方案缺少有效来源或含敏感文本，请检查后重试。')
      return
    }
    update((d) => {
      d.books = [
        validated.data,
        ...(d.books || []).filter((o) => o.id !== book.id),
      ]
    })
    pickBook(validated.data)
    notify('已保存到方案工坊')
  }
  function modify(b: Book, patch: Partial<Book>) {
    update((d) => {
      const row = d.books?.find((v) => v.id === b.id)
      if (row) Object.assign(row, patch)
    })
    restore({ ...b, ...patch })
  }
  const suggestion = useMemo(
    () => (textOk && picked.length ? manual(text, picked) : null),
    [text, picked, textOk],
  )
  const title = (
    <div className="rd-heading">
      <h1>方案工坊</h1>
      <button
        onClick={() => {
          change(draftInput)
          choose([])
          restore(undefined)
          say('')
        }}
      >
        <Plus size={16} />
        新方案
      </button>
    </div>
  )
  const history = (
    <aside className="rd-history">
      <h3>
        <ClipboardList size={17} />
        我的方案 <small>{books.length}</small>
      </h3>
      {books.length ? (
        books.map((b) => (
          <button
            key={b.id}
            aria-pressed={result?.id === b.id}
            onClick={() => pickBook(b)}
          >
            <b>{b.pain}</b>
            <small>
              {how[b.method]} · {b.done.length}/{b.plan.steps.length} 步
            </small>
            <span>{b.decision}</span>
          </button>
        ))
      ) : (
        <p>完成一份方案后，可以在这里跟踪步骤、记录客户反馈、调整方向。</p>
      )}
      <button className="rd-history-note" onClick={() => go('/pains')}>
        <NotebookPen size={15} />
        痛点本 {db.pains?.length || 0}
        <ArrowRight size={15} />
      </button>
    </aside>
  )
  if (result) {
    const b = result,
      p = b.plan
    const groups = [
      ['第一批客户', p.customer],
      ['验证的问题', p.problem],
      ['最小交付', p.offer],
      ...(p.economics ? [['一单能赚多少 · 假设试算', p.economics]] : []),
      ['去哪找人', p.channel],
    ]
    return (
      <>
        {title}
        <div className="rd-desk">
          <div>
            <article className="rd-plan">
              <div className="rd-plan-top">
                <small>
                  {how[b.method]} · {dateLabel(b.created)}
                </small>
                <h2>{b.pain}</h2>
                <div className="rd-actions">
                  <button
                    onClick={() => {
                      change({
                        pain: b.pain,
                        who: b.who,
                        resources: b.resources,
                      })
                      choose(b.refs.slice(0, 3))
                      restore(undefined)
                    }}
                  >
                    <ArrowLeft size={15} />
                    调整输入
                  </button>
                  <button
                    onClick={() =>
                      saveFile(
                        'BuildLens-验证方案.md',
                        exportPlan({ ...b, result: note }),
                      )
                    }
                  >
                    <Download size={15} />
                    导出方案
                  </button>
                </div>
              </div>
              <div className="rd-paper">
                <div className="rd-conclusion">
                  <b>
                    <FlaskConical size={18} />
                    {b.decision === '待验证'
                      ? p.verdict || '先做小样验证，尚无付费结论'
                      : '我的判断 · ' + b.decision}
                  </b>
                  <p>{p.validation}</p>
                </div>
                <div className="rd-blocks">
                  {groups.map(([title, value]) => (
                    <div key={title}>
                      <h3>{title}</h3>
                      <p>{value}</p>
                    </div>
                  ))}
                </div>
                <div className="rd-pitch">
                  <h3>
                    你可以这样问{' '}
                    <button onClick={() => copyText(p.pitch, notify)}>
                      <Copy size={14} />
                      复制
                    </button>
                  </h3>
                  <p>{p.pitch}</p>
                </div>
                <h3>
                  这一周怎么做{' '}
                  <small>
                    {b.done.length}/{p.steps.length}
                  </small>
                </h3>
                <progress value={b.done.length} max={p.steps.length} />
                {p.steps.map((step, i) => (
                  <label className="rd-step" key={i}>
                    <input
                      type="checkbox"
                      checked={b.done.includes(i)}
                      onChange={() =>
                        modify(b, {
                          done: b.done.includes(i)
                            ? b.done.filter((n) => n !== i)
                            : [...b.done, i],
                        })
                      }
                    />
                    <span>{step}</span>
                  </label>
                ))}
                <h3>参考怎么用</h3>
                <p className="pre">{p.adaptation}</p>
                {b.refs.map((r, i) => (
                  <a
                    className="rd-cite"
                    key={r.id}
                    href={r.url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {i + 1}. {r.name} · {r.kind}{' '}
                    {p.usedIds.includes(r.id) ? '' : ' · 未引用'}{' '}
                    <ArrowUpRight size={14} />
                  </a>
                ))}
                <h3>还要小心什么</h3>
                <p>{p.risks}</p>
                {b.method === 'manual' && (
                  <small>
                    本页按参考资料和你的输入套用验证步骤。未调用
                    AI，也没有验证市场需求。
                  </small>
                )}
                <hr />
                <label>
                  <b>实际反馈</b>
                  <textarea
                    rows={3}
                    maxLength={3000}
                    value={note}
                    placeholder="谁愿意试？谁拒绝了？他们给出的理由是什么？"
                    onChange={(e) => memo(e.target.value)}
                  />
                </label>
                <div className="rd-actions">
                  <select
                    aria-label="当前判断"
                    value={b.decision}
                    onChange={(e) =>
                      modify(b, {
                        decision: e.target.value as Book['decision'],
                      })
                    }
                  >
                    {['待验证', '继续试做', '换个方向', '暂时搁置'].map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                  <button
                    className="primary"
                    disabled={unsafeText(note)}
                    onClick={() => {
                      modify(b, { result: note })
                      notify('已保存复盘')
                    }}
                  >
                    保存复盘
                  </button>
                  <button
                    aria-label="删除方案"
                    onClick={() => {
                      if (confirm('确定删除这份方案及其反馈？')) {
                        update((d) => {
                          d.books = d.books?.filter((o) => o.id !== b.id)
                        })
                        restore(undefined)
                      }
                    }}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            </article>
          </div>
          {history}
        </div>
      </>
    )
  }
  return (
    <>
      {title}
      <p className="rd-copy">
        写下问题，选几条参考。先拿到一周验证清单，再决定要不要花时间开发。
      </p>
      <div className="rd-desk">
        <div className="rd-sheet">
          <div className="rd-headline">
            <h2>
              <i>1</i>你想解决什么问题？
            </h2>
            {!!db.pains?.length && (
              <select
                aria-label="从痛点本选择"
                value=""
                onChange={(e) => {
                  const r = db.pains?.find((n) => n.id === e.target.value)
                  if (r) {
                    change({ pain: r.pain, who: r.who, resources: r.resources })
                    choose(mix(catalog, r.pain + ' ' + r.who, []))
                    say('')
                  }
                }}
              >
                <option value="">从痛点本选择</option>
                {db.pains.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.pain.slice(0, 38)}
                  </option>
                ))}
              </select>
            )}
          </div>
          <div className="rd-tell">
            <textarea
              aria-label="想解决的问题"
              rows={3}
              maxLength={1200}
              placeholder="比如，每次给网店上新，都要反复整理供货商发来的表格…"
              value={text.pain}
              onChange={(e) => {
                change({ ...text, pain: e.target.value })
                say('')
              }}
            />
            <Voice
              append={(s) =>
                change({ ...text, pain: (text.pain + s).slice(0, 1200) })
              }
            />
          </div>
          <div className="rd-inputs">
            <label>
              想帮谁
              <input
                maxLength={300}
                value={text.who}
                placeholder="比如，跨境小店主"
                onChange={(e) => change({ ...text, who: e.target.value })}
              />
            </label>
            <label>
              我能用的资源
              <input
                maxLength={600}
                value={text.resources}
                placeholder="比如，会 Excel，每晚一小时"
                onChange={(e) => change({ ...text, resources: e.target.value })}
              />
            </label>
          </div>
          {!text.pain && (
            <div className="rd-suggest">
              <small>试个例子</small>
              {starters.slice(0, 3).map((e) => (
                <button
                  key={e.id}
                  onClick={() => {
                    const v = {
                      pain: e.detail!.pain,
                      who: e.detail!.who,
                      resources: '',
                    }
                    change(v)
                    choose(mix(catalog, v.pain, [just(e)]))
                  }}
                >
                  {e.lane}
                </button>
              ))}
            </div>
          )}
          {unsafeText(JSON.stringify(text)) && (
            <p className="warn">请先移除密钥和登录信息。</p>
          )}
          <hr />
          <div className="rd-headline">
            <h2>
              <i>2</i>挑选参考 <small>{picked.length}/3</small>
            </h2>
            <button disabled={!textOk || !loaded} onClick={match}>
              <RefreshCw size={14} />
              重新匹配
            </button>
          </div>
          <p className="rd-copy">
            先查 {loaded ? catalog.length.toLocaleString('en-US') : '…'}{' '}
            条资料，再按关键词和场景选取相关参考。可以替换，目录标签不等于成功经验。
          </p>
          {picked.map((r, i) => (
            <article className="rd-selected" key={r.id}>
              <div>
                <a href={r.url} target="_blank" rel="noreferrer">
                  {r.name} <ArrowUpRight size={14} />
                </a>
                <small>
                  {r.kind} · {r.source}
                </small>
                <p>{r.fact}</p>
                {linked[i].length > 0 && (
                  <em>匹配了 {linked[i].slice(0, 4).join('、')}</em>
                )}
              </div>
              <button
                aria-label={'移除参考 ' + r.name}
                onClick={() => choose(picked.filter((e) => e !== r))}
              >
                <X size={16} />
              </button>
            </article>
          ))}
          {warn && <p className="warn">{warn}</p>}
          {picked.length < 3 && (
            <button className="rd-add" onClick={() => go('/sources', '0')}>
              <Plus size={16} />
              从全球信源添加
            </button>
          )}
          <hr />
          <h2 id="rd-final">
            <i>3</i>先验证，再决定投入
          </h2>
          <p className="rd-copy">
            {preview
              ? '千问会从全库补充相关材料，提交前可逐条核对。生成验证清单仅使用本机模板。'
              : online
                ? '模型分析需单独确认。'
                : '本机可以生成验证步骤，也可以复制任务给你自己的 AI，带回分析结果。'}
          </p>
          <div className="rd-actions">
            {!picked.length || !textOk ? (
              <button
                className="rd-submit"
                disabled={!textOk || !loaded}
                onClick={match}
              >
                <ScanSearch size={16} />
                查找参考
              </button>
            ) : (
              <>
                <button
                  className="rd-submit"
                  onClick={() => save(manual(text, picked))}
                >
                  生成验证清单
                  <ArrowRight size={16} />
                </button>
                <Analysis
                  input={text}
                  catalog={catalog}
                  loaded={loaded}
                  refs={picked}
                  online={online}
                  onPlan={save}
                  notify={notify}
                  settings={settings}
                />
              </>
            )}
          </div>
        </div>
        <div className="rd-shortcut">
          {suggestion && (
            <aside className="rd-instant">
              <small>
                <FlaskConical size={16} /> 本机初筛 · 待验证
              </small>
              <h3>先试一次手工交付</h3>
              <p>{suggestion.plan.offer}</p>
              <b>先确认</b>
              <p>
                {!text.who
                  ? '谁有这个困扰，而且能决定是否付费？'
                  : !text.resources
                    ? '用现有技能能在一周内完成小样吗？'
                    : '能否约到一个客户，愿意拿真实任务复试？'}
              </p>
              <button
                onClick={() =>
                  document
                    .getElementById('rd-final')
                    ?.scrollIntoView({ block: 'center' })
                }
              >
                去做可行性分析 <ArrowRight size={15} />
              </button>
            </aside>
          )}
          {history}
        </div>
      </div>
    </>
  )
}
function just(e: Entry): RefItem {
  const { id, name, url, source, kind, pattern, fact } = e
  return { id, name, url, source, kind, pattern, fact }
}
