import { guest } from './guest'
import { SourceSearch } from './SourceSearch'
import { material, withMethods, gradeOf } from './material'
import {
  onlineReport,
  pageStatus,
  webDescription,
  hasExcerpt,
} from './synthesis'
import { citationParts } from './exports'
import './report3.css'
import { useState, useRef } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  CircleAlert,
  Calculator,
  FileText,
  Globe,
  LineChart,
  Lightbulb,
  PenLine,
  Plus,
  ScanLine,
  Sparkles,
  X,
} from 'lucide-react'
import { intent, post, type Item, type Ref, type Ask } from './match'
import {
  type Study,
  type StudyReport,
  type EvidenceRow,
  formatMoney,
  documentOf,
  studyReport,
} from './plan'
import {
  type Actions,
  Modal,
  Exporter,
  Star,
  Pin,
  Link,
  date,
  CopyButton,
} from './UI'
import { opportunityRequest } from './opportunitySchema'
import { containsKey } from './utils'
type Props = {
  s: Study
  a: Actions
  total: number
  patch: (changes: Partial<Study>) => void
  edit: (ask: Ask) => void
  web: { loading: boolean; items: Item[]; ok: string[]; queries: string[] }
  retryWeb: () => void
}
function block(r: Item) {
  return (
    r.limit ||
    (r.kind === 'case'
      ? '可以核对产品的做法，不能据此推断用户规模、实际收入或本地购买意愿。'
      : '请回看原始页面核实适用条件。')
  )
}

function AnalysisText({ s, text }: { s: Study; text: string }) {
  if (!s.ai) return text
  const allowed = s.refs.flatMap((v, i) =>
    s.ai?.usedIds.includes(v.id) ? [i + 1] : [],
  )
  return citationParts(text, allowed).map(({ text, n }, i) => {
    const v = s.refs[n - 1]
    if (!v || !/^https:\/\//i.test(v.url)) return text
    const name =
      '[' + n + '] ' + v.name + (onlineReport(s) ? ' · ' + pageStatus(v) : '')
    return (
      <a
        key={i}
        href={v.url}
        target="_blank"
        rel="noreferrer noopener"
        title={name}
        aria-label={'打开原文 ' + name}
        className="bl-cite"
      >
        {text}
      </a>
    )
  })
}

function Qwen({
  s,
  patch,
  close,
  notify,
}: {
  s: Study
  patch: Props['patch']
  close: () => void
  notify: Actions['notify']
}) {
  const [ids, set] = useState(
      new Set(
        s.refs
          .slice(0, 10)
          .filter((v) => v.group !== '我的资料' || v.grade === 'manual')
          .map((v) => v.id),
      ),
    ),
    [busy, wait] = useState(false),
    [err, error] = useState(''),
    [offline, setLocal] = useState(false),
    [ok, agree] = useState(false),
    lock = useRef(false)
  const local = guest || offline
  const online = onlineReport(s)
  const supplied = online
    ? {
        ...s,
        refs: s.refs.map((v) => ({
          ...v,
          desc: [webDescription(v), hasExcerpt(v) ? '原页片段　' + v.quote : '']
            .filter(Boolean)
            .join('。'),
          why: [v.category, pageStatus(v), v.why].filter(Boolean).join('。'),
        })),
      }
    : s
  const body = material(supplied, ids)
  function hide() {
    if (!lock.current) close()
  }
  return (
    <Modal
      title={guest ? '站主电脑 · 千问 3 分析' : '千问 Plus · 交叉分析'}
      close={hide}
      wide
    >
      <form
        className="pad fields"
        autoComplete="off"
        onSubmit={async (e) => {
          e.preventDefault()
          if (lock.current || !ok) return
          const f = e.currentTarget
          const request = {
            ...body,
            confirmed: true,
            requestId: crypto.randomUUID(),
          }
          if (!opportunityRequest.safeParse(request).success) {
            error('请移除含联系方式、指令或网址的文字，保留可核对的参考资料。')
            return
          }
          let credentials
          if (!local) {
            const key = f.elements.namedItem('apiKey') as HTMLInputElement
            const host = (
              f.elements.namedItem('workspace') as HTMLInputElement
            ).value.trim()
            const workspace = host
              .replace(/^https:\/\//, '')
              .replace(/\.cn-beijing\.maas\.aliyuncs\.com\/?$/, '')
            if (
              workspace &&
              (!/^[a-z0-9][a-z0-9-]{0,62}$/.test(workspace) ||
                workspace.startsWith('sk-'))
            ) {
              error('请确认北京地域的业务空间 ID。')
              return
            }
            credentials = { key: key.value.trim(), workspace }
            key.value = ''
          }
          lock.current = true
          wait(true)
          error('')
          try {
            const data =
              !guest && credentials
                ? await post('opportunity', { request, ...credentials })
                : await post('local-plan', { request })
            patch({
              ai: data.plan,
              provider:
                data.model === 'qwen3:4b' || local
                  ? guest
                    ? '站主电脑 · 千问 3 · 4B'
                    : '本机千问 3 · 4B'
                  : '千问 Plus',
              aiWarnings: data.warnings || [],
              recovery: data.recovery,
              research: s.research,
              refs: s.refs.filter((v) => ids.has(v.id)),
              tasks: data.plan.steps.map((text: string) => ({
                label: text,
                done: false,
              })),
            })
            notify(
              data.recovery ? '云端未完成，已用本机千问恢复' : '已生成千问方案',
            )
            close()
          } catch (e) {
            error(
              guest
                ? '站主电脑暂时无法完成分析。原报告已保留，请稍后再试。'
                : (e as Error).message,
            )
            agree(false)
          } finally {
            lock.current = false
            wait(false)
          }
        }}
      >
        <h2>{s.input.pain}</h2>
        <div className="small muted">
          {s.input.who}　{s.input.res}
        </div>
        <p>
          {s.research?.methodOnly && (
            <strong>
              未找到行业资料，仅用通用方法设计访谈，不得推断需求。{' '}
            </strong>
          )}
          {online
            ? '将用你的问题、补充条件和勾选的资料重新分析，不会重新搜索。'
            : '逐项核对将要发送的资料。模型只接收你的问题、补充条件和选中的摘要。'}
          返回内容会替换本研究的模型解读和引用，可先导出现有内容。
        </p>
        <div className="model-list">
          {supplied.refs.map((v) => (
            <div key={v.id}>
              <label className="flex">
                <input
                  type="checkbox"
                  disabled={busy}
                  checked={ids.has(v.id)}
                  onChange={() => {
                    const next = new Set(ids)
                    if (ids.has(v.id)) next.delete(v.id)
                    else next.add(v.id)
                    set(next)
                    agree(false)
                  }}
                />
                {v.name}
              </label>
              {ids.has(v.id) && (
                <small>
                  {v.desc} · {gradeOf(v)} · {v.why} · {block(v)}
                </small>
              )}
            </div>
          ))}
        </div>
        {!guest && (
          <>
            {' '}
            <div className="flex">
              <button
                type="button"
                className="secondary"
                disabled={busy}
                onClick={() => {
                  setLocal(!local)
                  agree(false)
                  error('')
                }}
              >
                {local ? '切换到百炼千问 Plus' : '改用本机千问 3 · 不调用百炼'}
              </button>
            </div>
            <label hidden={local} style={local ? { display: 'none' } : {}}>
              百炼 API Key · 仅本次使用
              <input
                required={!local}
                name="apiKey"
                type="password"
                placeholder="在这里粘贴，密钥不会写入报告或本机资料"
                autoComplete="new-password"
              />
            </label>
            <details hidden={local}>
              <summary>专属业务空间（选填）</summary>
              <input
                name="workspace"
                placeholder="北京业务空间 ID 或专属域名"
              />
            </details>
          </>
        )}
        <label className="flex">
          <input
            type="checkbox"
            checked={ok}
            onChange={(e) => agree(e.target.checked)}
          />
          {guest
            ? '同意发送至站主电脑，用千问 3 更新报告。不消耗联网次数，请先移除敏感信息。'
            : local
              ? '在本机 Ollama 上运行千问 3，确认更新当前报告。'
              : '我已检查隐私，同意调用一次千问 Plus，由百炼按量计费。临时故障或格式异常时会尝试本机千问 3，不重复调用百炼。'}
        </label>
        {err && (
          <p role="alert" className="warning">
            {err}
          </p>
        )}
        <button
          type="submit"
          className="primary"
          disabled={!ok || !ids.size || busy}
        >
          <Sparkles />
          {busy
            ? '千问正在分析，请勿重复提交…'
            : '确认调用一次 · ' + ids.size + ' 条参考'}
        </button>
      </form>
    </Modal>
  )
}

type View = Pick<Props, 's' | 'patch' | 'a'> & {
  report: StudyReport
  go: (tab: number) => void
}
function Excerpt({ row }: { row: EvidenceRow }) {
  return (
    <>
      {row.quote && (
        <blockquote>
          <b>网页摘录</b>
          {row.quote}
        </blockquote>
      )}
      {row.desc && <p>{row.desc}</p>}
    </>
  )
}
function Origin({ row }: { row: EvidenceRow }) {
  return (
    <span
      className="bl-kind"
      data-layer={row.supplement ? 'other' : row.excluded ? 'excluded' : 'base'}
    >
      {row.origin}
      {row.excluded
        ? ' · 已排除'
        : row.supplement
          ? ''
          : row.cited
            ? ' · 模型引用'
            : ''}
    </span>
  )
}
function PeerComparison({ report, s, go }: View) {
  const { highlights, proof, human, note, extra } = report
  return (
    <section className="bl-card bl-study-comparison">
      <div className="bl-between">
        <h2>
          <BookOpen /> {highlights.length ? '同行怎么处理' : '资料能说明什么'}
        </h2>
        <button className="subtle" onClick={() => go(1)}>
          全部来源 <ArrowRight />
        </button>
      </div>
      {highlights.map((row) => (
        <article
          className={
            'bl-peer' + (row.origin === '人工补查' ? ' manual-line' : '')
          }
          key={row.n}
        >
          <div className="bl-meta">
            <Origin row={row} />
            <span>{row.v.source}</span>
          </div>
          <h3>
            <Link url={row.v.url}>
              [{row.n}] {row.v.name}
            </Link>
          </h3>
          <Excerpt row={row} />
          {(row.v.limit || (row.origin === '联网资料' && !row.quote)) && (
            <p className="bl-bound">{row.limit}</p>
          )}
        </article>
      ))}
      {!!(human || note) && (
        <div className="bl-comment">
          <h3>{human || !s.ai ? '差别在哪里' : '模型对照意见'}</h3>
          <p>
            <AnalysisText s={s} text={human || note} />
          </p>
        </div>
      )}
      <p className="bl-bound">{proof}</p>
      {(!!report.manual.length || !!extra.length) && (
        <p className="bl-caption">
          人工补查和本机候选独立列出，均未计入联网结果。
        </p>
      )}
      {extra.length > 0 && (
        <details className="bl-fold">
          <summary>
            本机资料对照 · {extra.length} 条 <ChevronDown size={15} />
          </summary>
          {extra.map((row) => (
            <div key={row.n} className="bl-extra">
              <Link url={row.v.url}>
                [{row.n}] {row.v.name}
              </Link>
              <p>{row.desc}</p>
              {row.v.why && <p className="bl-bound">{row.v.why}</p>}
            </div>
          ))}
        </details>
      )}
    </section>
  )
}

function SampleBody({ text }: { text: string }) {
  const bits = text.split('\n')
  const nodes = []
  for (let i = 0; i < bits.length; i++) {
    const b = bits[i]
    if (b.includes('\t')) {
      const head = b.split('\t')
      const body = []
      while (bits[i + 1]?.includes('\t')) body.push(bits[++i].split('\t'))
      nodes.push(
        <div key={i} className="bl-grid-scroll">
          <table>
            <thead>
              <tr>
                {head.map((v, j) => (
                  <th scope="col" key={j}>
                    {v}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {body.map((line, j) => (
                <tr key={j}>
                  {line.map((v, k) => (
                    <td key={k}>{v}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      )
    } else if (b.trim()) nodes.push(<p key={i}>{b}</p>)
  }
  return <div className="bl-specimen">{nodes}</div>
}
function Sample({ report, s, a, patch }: View) {
  const [editing, set] = useState(false)
  const { sample, proposal: idea } = report
  if (!sample && !editing && s.custom === undefined) return null
  return (
    <section className="bl-card bl-study-sample">
      <div className="bl-between">
        <h2>
          <FileText />
          {s.custom !== undefined
            ? '我的交付稿'
            : idea.kind === '示例'
              ? '交付样稿'
              : '产品说明'}
        </h2>
        <div className="flex">
          <button className="subtle" onClick={() => set((v) => !v)}>
            {editing ? (
              <>
                <Check />
                完成
              </>
            ) : (
              <>
                <PenLine />
                编辑
              </>
            )}
          </button>
          <CopyButton text={sample}>复制</CopyButton>
        </div>
      </div>
      <p className="bl-caption">
        {s.custom !== undefined
          ? '已保存在这个浏览器，导出时包含你的修改。'
          : idea.kind === '示例'
            ? '以下为虚构示例，可复制或直接编辑。'
            : '按本次需求拟定的交付范围，尚未验证。'}
      </p>
      {editing ? (
        <textarea
          rows={12}
          autoFocus
          value={sample}
          aria-label="编辑交付样稿"
          maxLength={4000}
          onChange={(e) => {
            if (containsKey(e.target.value)) a.notify('样稿不能包含密钥。')
            else patch({ custom: e.target.value })
          }}
        />
      ) : (
        <SampleBody text={sample} />
      )}
      {editing && s.custom !== undefined && (
        <button
          className="subtle"
          onClick={() => {
            if (confirm('恢复初始内容会清除这个样稿的个人修改。确认恢复？'))
              patch({ custom: undefined })
          }}
        >
          恢复初始内容
        </button>
      )}
    </section>
  )
}

function Business({ report, go, s }: View) {
  const { proposal: idea, economics: cost } = report
  if (!idea.audience && !idea.value && !cost.model && !cost.ready) return null
  return (
    <section className="bl-card bl-study-cost">
      <h2>
        <LineChart />
        这项服务怎么收费
      </h2>
      {idea.audience && (
        <p>
          <strong>潜在使用者　</strong>
          <AnalysisText s={s} text={s.input.who || idea.audience} />
        </p>
      )}
      {idea.value && (
        <p>
          <AnalysisText s={s} text={idea.value} />
        </p>
      )}
      <div className="bl-price-summary">
        <h3>
          {cost.model
            ? '模型报价假设 · 已复算'
            : cost.ready
              ? '工作区试算'
              : '报价待定'}
        </h3>
        <p>{cost.model || cost.local}</p>
        {cost.conflicts[0] && (
          <p className="bl-caution">{cost.conflicts[0].note}</p>
        )}
        <button className="subtle" onClick={() => go(2)}>
          代入实际成本 <ArrowRight />
        </button>
      </div>
      <p className="bl-caption">{cost.caption}</p>
    </section>
  )
}

function Coverage({ report, s }: { report: StudyReport; s: Study }) {
  const { web, coverage } = report
  return (
    <div className="coverage-strip">
      {web && (
        <>
          <span>
            <b>{s.research?.examined || 0}</b> 个候选网页
          </span>
          <span>
            <b>{web.matched}</b> 取得摘录
          </span>
          <span>
            <b>{web.sites}</b> 个网站有直接依据
          </span>
        </>
      )}
      {coverage && <span>{coverage}</span>}
      {!web && !coverage && <span>{s.refs.length} 条本机参考</span>}
    </div>
  )
}
function Analysis({ report, s }: View) {
  const { notices, human, note, trace, review } = report
  return (
    <details className="bl-card bl-fold bl-audit">
      <summary>
        <ScanLine size={17} />
        检索记录与核查说明 <ChevronDown size={16} />
      </summary>
      <Coverage report={report} s={s} />
      {trace.map((x, i) => (
        <p key={i}>{x}</p>
      ))}
      {s.research?.task && <p>检索方向　{s.research.task}</p>}
      {human && note && (
        <p>
          模型对照意见　
          <AnalysisText s={s} text={note} />
        </p>
      )}
      {s.ai?.verdict && (
        <p>
          模型初判 · 待核　
          <AnalysisText s={s} text={s.ai.verdict} />
        </p>
      )}

      {notices.map((x, i) => (
        <p key={i}>{x}</p>
      ))}
      {review.flags.map((f, i) => (
        <div className="bl-extra" key={i}>
          <p>
            <strong>{f.field}　</strong>
            {f.note}
          </p>
          {f.excerpt && <small>待核片段「{f.excerpt}」</small>}
        </div>
      ))}
      <p className="bl-caption">
        本机仅对照输入和来源摘要、复算可识别的公式，未核实成交或利润。
      </p>
    </details>
  )
}

function Summary(view: View) {
  const { report, s } = view
  const { proposal: idea, focus, risk } = report
  return (
    <>
      <div className="bl-columns">
        <div className="bl-stack">
          <section className="bl-card bl-study-lead focus">
            <div className="bl-eyebrow">
              <Lightbulb size={15} /> {focus}
            </div>
            <h2>
              <AnalysisText s={s} text={idea.title} />
            </h2>
            <p>
              <AnalysisText s={s} text={idea.point} />
            </p>
            <p className="bl-design">
              <AnalysisText s={s} text={idea.design} />
            </p>
            {risk[0] && (
              <div className="bl-caution">
                <CircleAlert size={16} />
                <span>{risk[0].note}</span>
              </div>
            )}
          </section>
          {s.ai && idea.kind === '示例' && (
            <section className="bl-card bl-specific">
              <h2>这次问题的模型建议</h2>
              <p>
                <AnalysisText s={s} text={s.ai.problem} />
              </p>
              <p>
                <AnalysisText s={s} text={s.ai.offer} />
              </p>
              <p className="bl-bound">
                <AnalysisText s={s} text={s.ai.risks} />
              </p>
            </section>
          )}
          <PeerComparison {...view} />
        </div>
        <aside className="bl-stack">
          <Sample {...view} />
          <section className="bl-card bl-limits">
            <h2>方案的边界</h2>
            <p>
              <AnalysisText s={s} text={idea.constraint} />
            </p>
          </section>
          <Business {...view} />
        </aside>
      </div>
      <Analysis {...view} />
    </>
  )
}

function CostEditor({ s, patch, report }: View) {
  const {
    economics: cost,
    review: { model },
  } = report
  return (
    <div className="bl-columns">
      <section className="bl-card bl-study-cost">
        <h2>
          <Calculator />
          每单能留下多少
        </h2>
        <p>工作区的参数可以自由修改，模型原有的假设会保留在旁边。</p>
        <div className="bl-money">
          {(
            [
              ['price', '报价 / 元'],
              ['cost', '直接支出 / 元'],
              ['minutes', '交付耗时 / 分钟'],
              ['rate', '时间成本 / 元每小时'],
            ] as const
          ).map(([key, name]) => (
            <label key={key}>
              {name}
              <input
                type="number"
                min="0"
                max="10000000"
                step="any"
                value={s[key] || ''}
                placeholder="0"
                onChange={(e) =>
                  patch({
                    [key]: Math.min(
                      1e7,
                      Math.max(0, Number(e.target.value) || 0),
                    ),
                  })
                }
              />
            </label>
          ))}
        </div>
        <div
          className="bl-amount"
          aria-live="polite"
          data-loss={cost.ready && cost.after < 0}
        >
          <span>单次预计结余</span>
          <strong>
            {!s.price
              ? '暂未报价'
              : !cost.ready
                ? '缺少工时或时薪'
                : formatMoney(cost.after)}
          </strong>
          <p>
            {cost.ready
              ? '保本价 ' +
                formatMoney(cost.threshold) +
                '，其中人工成本 ' +
                formatMoney(cost.labor) +
                '。'
              : cost.local}
          </p>
        </div>
        <p className="bl-caption">{cost.caption}</p>
      </section>
      <aside className="bl-stack">
        <section className="bl-card bl-study-cost">
          <h2>模型试算</h2>
          <p>
            {cost.model ||
              '没有读到完整的模型报价。工作区试算与市场价格相互独立。'}
          </p>
          {model && (
            <>
              <p className="bl-bound">{cost.modelLine}</p>
              <button
                className="secondary"
                onClick={() =>
                  patch({
                    price: model.price,
                    cost: model.cost,
                    minutes: model.minutes,
                    rate: model.rate,
                  })
                }
              >
                采用这组参数
              </button>
            </>
          )}
          {cost.conflicts.map((f, i) => (
            <p className="bl-caution" key={i}>
              {f.note}
            </p>
          ))}
          {s.ai?.economics && (
            <details className="bl-fold">
              <summary>
                原始试算 · 待核 <ChevronDown size={15} />
              </summary>
              <p>{s.ai.economics}</p>
            </details>
          )}
        </section>
      </aside>
    </div>
  )
}

function SourceDetails({
  row,
  a,
  remove,
}: {
  row: EvidenceRow
  a: Actions
  remove?: () => void
}) {
  const { v, n } = row
  return (
    <article
      className={'bl-card ' + (row.supplement ? 'bl-supplement' : 'ref-entry')}
    >
      <div className="bl-between">
        <div className="bl-meta">
          <Origin row={row} />
          <span>{row.detail}</span>
        </div>
        <div className="flex">
          <Star v={v} a={a} />
          {row.supplement && <Pin v={v} a={a} />}
          {remove && (
            <button
              className="icon"
              aria-label={'移除参考 ' + v.name}
              onClick={remove}
            >
              <X />
            </button>
          )}
        </div>
      </div>
      <h3>
        <Link url={v.url}>
          [{n}] {v.name}
        </Link>
      </h3>
      <p className="bl-caption">
        {v.source}
        {v.category && '　·　' + v.category}
      </p>
      <Excerpt row={row} />
      {!row.quote && v.quote && v.quote !== v.desc && !v.web && (
        <blockquote>摘要命中　{v.quote}</blockquote>
      )}
      {v.why && (
        <p className="bl-bound">
          <b>相关之处　</b>
          {v.why}
        </p>
      )}
      <p className="bl-bound">
        <b>局限　</b>
        {row.limit}
      </p>
    </article>
  )
}

function Sources({
  report,
  s,
  a,
  web,
  retryWeb,
  edit,
  patch,
}: Props & { report: StudyReport }) {
  const [filter, set] = useState('全部')
  const { rows } = report
  const filters: [string, EvidenceRow[]][] = [
    ['全部', rows],
    [
      '同场景',
      rows.filter(
        (r) => r.v.grade === 'direct' && !r.excluded && !r.supplement,
      ),
    ],
    ['有摘录', rows.filter((r) => !!r.quote)],
    ['模型引用', rows.filter((r) => r.cited && !r.excluded)],
    ['本机摘要', rows.filter((r) => r.origin === '本机摘要')],
    ['人工补查', report.manual],
    ['本机候选', report.extra],
    ['已排除', rows.filter((r) => r.excluded)],
  ]
  const selected =
    filters.find(([name, items]) => name === filter && items.length) ??
    filters[0]
  const add = (refs: Ref[]) => {
    if (s.ai) {
      a.notify('模型分析引用已固定，调整问题可另建研究。')
      return
    }
    if (refs.length > 10) {
      a.notify('最多 10 条参考，请先移除一条')
      return
    }
    patch({ refs })
  }
  const more = [...(s.projects?.entries || []), ...web.items].filter(
    (v, i, list) => list.findIndex((x) => x.url === v.url) === i,
  )
  return (
    <>
      <div className="bl-card bl-reach">
        <h2>证据范围</h2>
        <p>
          {report.proof}
          {rows.some((r) => r.origin === '本机摘要') &&
            '本机摘要纳入模型材料，未计入联网搜索。'}
          {report.manual.length || report.extra.length
            ? '人工补查和本机候选是独立补充，没有计入本次联网结果。'
            : ''}
        </p>
        {filters.slice(1).some(([, items]) => items.length) && (
          <div
            className="bl-meta bl-filters"
            role="group"
            aria-label="筛选信源"
          >
            {filters.map(
              ([name, items]) =>
                items.length > 0 && (
                  <button
                    key={name}
                    aria-pressed={selected[0] === name}
                    onClick={() => set(name)}
                  >
                    {name} {items.length}
                  </button>
                ),
            )}
          </div>
        )}
        {!rows.length && (
          <button className="secondary" onClick={() => edit(s.input)}>
            补充问题
          </button>
        )}
      </div>
      <div className="bl-sources">
        {selected[1].map((row) => (
          <SourceDetails
            key={row.n}
            row={row}
            a={a}
            remove={
              s.ai || row.supplement
                ? undefined
                : () => add(s.refs.filter((v) => v.id !== row.v.id))
            }
          />
        ))}
      </div>
      {!report.online && (
        <section className="bl-card">
          {!guest && !s.ai && <SourceSearch s={s} patch={patch} add={add} />}
          <div className="bl-between">
            <h3>公开目录</h3>
            <button
              className="subtle"
              disabled={web.loading}
              onClick={retryWeb}
            >
              <Globe />
              {web.loading ? '查询中…' : '检索公开目录'}
            </button>
          </div>
          <p className="bl-caption">
            {web.queries.length
              ? web.queries.join(' · ') +
                '　' +
                (web.ok.join(' / ') || '本次未取得结果')
              : guest
                ? '将由站主电脑向公开目录发送主题词。'
                : '仅发送公共主题词，保留问题原文在本机。'}
          </p>
          {more.map((v) => (
            <div key={v.url} className="web-entry">
              <div>
                <Link url={v.url}>{v.name}</Link>
                <small>{v.desc}</small>
              </div>
              {!s.ai && (
                <button
                  className="subtle"
                  disabled={s.refs.some(
                    (r) => r.id === v.id || r.url === v.url,
                  )}
                  onClick={() =>
                    add([
                      ...s.refs,
                      { ...v, grade: 'manual', why: '自选公开目录资料' },
                    ])
                  }
                >
                  <Plus />
                  采用
                </button>
              )}
            </div>
          ))}
        </section>
      )}
    </>
  )
}

export function Report(props: Props) {
  const { s, a, patch, edit } = props
  const [tab, activate] = useState(0)
  const [ai, toggle] = useState(false)
  const report = studyReport(s)
  const go = (n: number) => {
    activate(n)
    scrollTo(0, 0)
  }
  const { online, rows } = report
  const view = { report, s, a, patch, go }
  return (
    <div className={'report bl-study' + (online ? ' bl-web-report' : '')}>
      <div className="bl-between bl-toolbar">
        <button className="subtle" onClick={() => edit(s.input)}>
          <ArrowLeft /> 调整问题
        </button>
        <div className="flex wrap">
          <button
            className="secondary"
            disabled={!s.refs.length && (online || !s.research?.examined)}
            onClick={() => toggle(true)}
          >
            <Sparkles />
            {guest
              ? '千问 3 分析'
              : online
                ? '重新分析资料'
                : s.refs.length
                  ? '千问深化'
                  : '分析通用方法'}
          </button>
          <Exporter doc={documentOf(s, report)} notify={a.notify} />
        </div>
      </div>
      <header className="report-title">
        <div className="bl-meta">
          <span>{s.research?.field || intent(s.input).label}</span>
          <span>
            {guest
              ? report.record.replace('本机资料草案', '资料检索草案')
              : report.record}
          </span>
          <span>{date(s.created)}</span>
        </div>
        <h1>{s.input.pain}</h1>
        {(s.input.who || s.input.res) && (
          <p>{[s.input.who, s.input.res].filter(Boolean).join('　·　')}</p>
        )}
        {report.notices.length > 0 && (
          <p className="bl-status">{report.notices[0]}</p>
        )}
        {guest && (
          <p className="bl-caption">
            好友分享 ·
            资料检索由站主电脑处理。报告中的「本机」指共享工作区，研究记录保存在你的浏览器。
          </p>
        )}
        <Coverage report={report} s={s} />
      </header>
      <div className="tabs">
        {['研究结论', '来源与原文 · ' + rows.length, '试算成本'].map((x, i) => (
          <button key={i} aria-pressed={tab === i} onClick={() => go(i)}>
            {x}
          </button>
        ))}
      </div>
      {tab === 0 && <Summary {...view} />}
      {tab === 1 && <Sources {...props} report={report} />}
      {tab === 2 && <CostEditor {...view} />}
      {ai && (
        <Qwen
          s={withMethods(s)}
          patch={patch}
          close={() => toggle(false)}
          notify={a.notify}
        />
      )}
    </div>
  )
}
