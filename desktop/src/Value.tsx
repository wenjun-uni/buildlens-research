import { useState, useRef, useEffect } from 'react'
import {
  ArrowUpRight,
  ArrowRight,
  Copy,
  Download,
  Pencil,
  Plus,
  Trash2,
  X,
  MessageCircle,
  FlaskConical,
  Check,
} from 'lucide-react'
import { z } from 'zod'
import { saveFile, containsKey } from './utils'
import './value.css'

const key = 'bl-value-v1'
const tiers = ['起步', '进阶', '专业']
const useCases = ['第一次试做小生意', '每周验证几个方向', '同时跟进多个项目']
const columns = [
  ['tried', '亲自动手'],
  ['again', '次日复用'],
  ['intent', '明确愿付'],
] as const
const status = z.enum(['待确认', '是', '否'])
const price = z.number().min(19.9).max(99999)
const person = z.object({
  code: z.string().min(1).max(24),
  date: z.string().max(10),
  tried: status,
  again: status,
  intent: status,
  quote: price.nullable(),
  received: z.number().min(0).max(999999).nullable(),
  block: z.string().max(500),
  next: z.string().max(500),
})
const schema = z.object({
  rows: z.array(person),
  plans: z
    .array(
      z.object({
        price,
        count: z.number().int().min(0).max(99999),
        uses: z.number().int().min(1).max(9999),
      }),
    )
    .length(3),
})
type Row = z.infer<typeof person>
type Store = z.infer<typeof schema>
type Props = { mode: 'feedback' | 'pricing'; notify: (s: string) => void }
const empty: Store = {
  rows: [],
  plans: [
    { price: 19.9, count: 0, uses: 10 },
    { price: 59, count: 0, uses: 50 },
    { price: 199, count: 0, uses: 200 },
  ],
}
function load() {
  try {
    const raw = localStorage.getItem(key)
    return {
      raw,
      data: raw === null ? empty : schema.parse(JSON.parse(raw)),
      broken: false,
    }
  } catch {
    return { raw: null, data: empty, broken: true }
  }
}
const money = (v: number) =>
  v.toLocaleString('zh-CN', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 2,
  })
function fresh(rows: Row[]): Row {
  let n = 1
  while (rows.some((r) => r.code === 'T-' + String(n).padStart(3, '0'))) n++
  const now = new Date()
  return {
    code: 'T-' + String(n).padStart(3, '0'),
    date: new Date(+now - now.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 10),
    tried: '待确认',
    again: '待确认',
    intent: '待确认',
    quote: null,
    received: null,
    block: '',
    next: '',
  }
}
function download(rows: Row[]) {
  const grid = [
    [
      '匿名编号',
      '首次记录日',
      '亲自动手',
      '次日复用',
      '明确愿付',
      '询问月价（元）',
      '首笔实收（元）',
      '遇到的困难',
      '下一步建议',
    ],
    ...rows.map((r) => [
      r.code,
      r.date,
      r.tried,
      r.again,
      r.intent,
      r.quote ?? '',
      r.received ?? '',
      r.block,
      r.next,
    ]),
  ]
  const csv = grid
    .map((row) =>
      row
        .map(
          (v) =>
            '"' +
            (/^\s*[=+@-]|^[\t\n\r]/.test(String(v)) ? "'" : '') +
            String(v).replace(/"/g, '""') +
            '"',
        )
        .join(','),
    )
    .join('\r\n')
  saveFile('BuildLens-匿名反馈.csv', '\uFEFF' + csv)
}
const cents = (value: number) => Math.round(value * 100)
const sum = (values: number[]) => values.reduce((n, v) => n + cents(v), 0) / 100

export function Value({ mode, notify }: Props) {
  const [snapshot, set] = useState(load)
  const { rows, plans } = snapshot.data
  const [draft, edit] = useState<Row>(() => fresh(rows))
  const [original, identify] = useState('')
  const [error, fail] = useState('')
  const dialog = useRef<HTMLDialogElement>(null)
  const [copyFailed, manual] = useState(false)
  const [offer, change] = useState(0)
  const feedback = mode === 'feedback'
  useEffect(() => {
    dialog.current?.close()
    manual(false)
    fail('')
  }, [mode])
  function persist(data: Store) {
    try {
      if (snapshot.broken)
        throw Error('浏览器存储不可用或旧数据无法读取。请先检查此浏览器。')
      if (localStorage.getItem(key) !== snapshot.raw)
        throw Error('另一个标签页已更新，请刷新后重试。')
      const raw = JSON.stringify(schema.parse(data))
      localStorage.setItem(key, raw)
      set({ data, raw, broken: false })
      fail('')
      return true
    } catch (e) {
      const msg =
        e instanceof Error && e.name === 'Error'
          ? e.message
          : '保存失败，请检查输入和浏览器的可用空间。'
      fail(msg)
      if (!dialog.current?.open) notify(msg)
      return false
    }
  }
  function open(row?: Row) {
    identify(row?.code || '')
    edit(row || fresh(rows))
    fail('')
    dialog.current?.showModal()
  }
  function save() {
    const code = draft.code.trim().normalize('NFKC').toUpperCase()
    if (!code || code.length > 24) return fail('请填入 1 至 24 位匿名编号。')
    if (rows.some((r) => r.code !== original && r.code === code))
      return fail('编号已存在，请直接编辑这位测试者。')
    if (
      containsKey(JSON.stringify(draft)) ||
      /1[3-9]\d{9}|[\w.+-]+@[\w.-]+\.[a-z]+/i.test(JSON.stringify(draft))
    )
      return fail('请删除密钥、电话和邮箱，只使用匿名记录。')
    if (draft.again === '是' && draft.tried !== '是')
      return fail('记录次日复用前，请先确认对方已动手。')
    const entry = { ...draft, code }
    if (
      persist({
        plans,
        rows: original
          ? rows.map((r) => (r.code === original ? entry : r))
          : [entry, ...rows],
      })
    ) {
      dialog.current?.close()
      notify(original ? '已更新反馈' : '已记录一位测试者')
    }
  }
  const paid = rows.filter((r) => (r.received ?? 0) > 0)
  const cash = sum(paid.map((r) => r.received!))
  const stats = [
    ...columns.map(([k, label]) => ({
      label,
      n: rows.filter((r) => r[k] === '是').length,
      pending: rows.filter((r) => r[k] === '待确认').length,
    })),
    {
      label: '实际付款',
      n: paid.length,
      pending: rows.filter((r) => r.received === null).length,
    },
  ]
  const [values, update] = useState(() =>
    plans.map((p) => ({
      price: String(p.price),
      uses: String(p.uses),
      count: String(p.count),
    })),
  )
  const model = values.map((v) => ({
    price: Number(v.price),
    uses: Number(v.uses),
    count: Number(v.count),
  }))
  const valid =
    values.every(
      (v) =>
        Object.values(v).every(Boolean) && /^\d+(?:\.\d{1,2})?$/.test(v.price),
    ) && schema.shape.plans.safeParse(model).success
  const chosen = valid ? model[offer] : plans[offer]
  const monthly = sum(model.map((p) => (cents(p.price) * p.count) / 100))
  const total = model.reduce((s, p) => s + p.count, 0)
  const active = rows.filter((r) => r.quote === chosen.price)
  const questions = `1. 上次遇到这个问题，你花了多久，最后怎么解决的？
2. 今天哪一步你自己试过？哪里让你停下来了？
3. 第二天有没有再打开？回来具体做了什么？
4. 免费体验 7 天后，若每月 ¥${money(chosen.price)}、含 ${chosen.uses} 次分析，你会继续吗？什么会让你决定付钱或放弃？`
  async function copy() {
    try {
      await navigator.clipboard.writeText(questions)
      notify('已复制四个访谈问题')
      manual(false)
    } catch {
      manual(true)
    }
  }
  return (
    <div className="value-page">
      <header className="value-head">
        <div>
          <div className="value-kicker">
            {feedback
              ? 'FIELD NOTES　 /　用户研究'
              : 'MEMBERSHIP　 /　定价实验'}
          </div>
          <h1>{feedback ? '用户反馈' : '会员方案'}</h1>
          <p>
            {feedback
              ? '一人一行。初次试用记下动作，次日回来补记，再追踪真正收到的钱。'
              : '先给 7 天免费体验，再询问用户是否愿意按月续用。这里仅供试算，未接入支付。'}
          </p>
        </div>
        {feedback ? (
          <div className="value-buttons">
            <button disabled={!rows.length} onClick={() => download(rows)}>
              <Download />
              导出 CSV
            </button>
            <button className="value-primary" onClick={() => open()}>
              <Plus />
              记录反馈
            </button>
          </div>
        ) : (
          <a href="#feedback">
            查看用户反馈 <ArrowUpRight />
          </a>
        )}
      </header>
      {snapshot.broken && (
        <p className="value-error" role="alert">
          未能读取浏览器存储，暂时无法保存。请保留原始数据。
        </p>
      )}
      {feedback ? (
        <>
          <section className="value-metrics" aria-label="用户行为统计">
            <div>
              <span>匿名测试者</span>
              <strong>{rows.length}</strong>
              <small>人次按编号去重</small>
            </div>
            {stats.map((s) => (
              <div key={s.label}>
                <span>{s.label}</span>
                <strong>
                  {s.n}
                  <em>
                    {rows.length
                      ? ((s.n / rows.length) * 100)
                          .toFixed(1)
                          .replace(/\.0$/, '') + '%'
                      : '—'}
                  </em>
                </strong>
                <small>{s.pending} 人待确认</small>
              </div>
            ))}
          </section>
          <div className="value-bar">
            <h2>访谈记录</h2>
            <span>
              首笔实收合计　<b>¥{money(cash)}</b>
            </span>
          </div>
          {!rows.length ? (
            <section className="value-empty">
              <MessageCircle />
              <div>
                <h3>从第一位真实测试者开始</h3>
                <p>
                  请对方演示一次最近的操作。没有观察到的行为，先标为「待确认」。
                </p>
              </div>
              <button onClick={() => open()}>
                添加第一条 <ArrowRight />
              </button>
            </section>
          ) : (
            <section className="value-list">
              {rows.map((r) => (
                <article key={r.code}>
                  <div className="value-row">
                    <div>
                      <h3>{r.code}</h3>
                      <small>{r.date}</small>
                    </div>
                    {columns.map(([k, label]) => (
                      <div key={k}>
                        <small>{label}</small>
                        <b data-yes={r[k] === '是'}>{r[k]}</b>
                      </div>
                    ))}
                    <div>
                      <small>询问月价</small>
                      <b>{r.quote === null ? '—' : '¥' + money(r.quote)}</b>
                    </div>
                    <div>
                      <small>首笔实收</small>
                      <b>
                        {r.received === null
                          ? '待确认'
                          : '¥' + money(r.received)}
                      </b>
                    </div>
                    <div className="value-buttons">
                      <button
                        onClick={() => open(r)}
                        aria-label={'编辑 ' + r.code}
                      >
                        <Pencil />
                      </button>
                      <button
                        aria-label={'删除 ' + r.code}
                        onClick={() => {
                          if (
                            confirm(
                              '删除 ' + r.code + ' 的记录？统计会同时更新。',
                            ) &&
                            persist({
                              plans,
                              rows: rows.filter((p) => p !== r),
                            })
                          )
                            notify('已删除记录')
                        }}
                      >
                        <Trash2 />
                      </button>
                    </div>
                  </div>
                  {(r.block || r.next) && (
                    <div className="value-evidence">
                      {r.block && (
                        <p>
                          <b>困难</b>
                          {r.block}
                        </p>
                      )}
                      {r.next && (
                        <p>
                          <b>下一步</b>
                          {r.next}
                        </p>
                      )}
                    </div>
                  )}
                </article>
              ))}
            </section>
          )}
          <small className="value-note">
            比例按全部匿名编号计算，待确认计入分母。明确愿付仅代表受访者表态，实收只统计手工登记的首次到账。
          </small>
        </>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (valid && persist({ rows, plans: model }))
              notify('已保存本机试算')
          }}
        >
          <section className="value-sheet">
            <div className="value-line">
              <h2>每月方案</h2>
              <span>人民币 · 编辑数字即可重算</span>
            </div>
            {tiers.map((tier, i) => (
              <div className="value-tier" key={tier}>
                <div>
                  <small>0{i + 1}</small>
                  <h3>{tier}</h3>
                  <p>{useCases[i]}</p>
                </div>
                {(
                  [
                    ['price', '月价 / 元'],
                    ['uses', '每月分析 / 次'],
                    ['count', '假设订阅 / 人'],
                  ] as const
                ).map(([k, label]) => (
                  <label key={k}>
                    {label}
                    <input
                      type="number"
                      aria-label={tier + label}
                      value={values[i][k]}
                      required
                      min={k === 'price' ? 19.9 : k === 'uses' ? 1 : 0}
                      step={k === 'price' ? 0.01 : 1}
                      max={k === 'uses' ? 9999 : 99999}
                      onChange={(e) =>
                        update(
                          values.map((v, j) =>
                            j === i ? { ...v, [k]: e.target.value } : v,
                          ),
                        )
                      }
                    />
                  </label>
                ))}
              </div>
            ))}
            <div className="value-total">
              <div>
                <span>假设月收入　/　{valid ? total : '—'} 人</span>
                <strong>{valid ? '¥' + money(monthly) : '请检查数值'}</strong>
                <small>所有档位月价最低 ¥19.90。未扣除模型、托管等成本。</small>
              </div>
              <button type="submit" disabled={!valid}>
                <Check />
                保存试算
              </button>
            </div>
          </section>
        </form>
      )}
      <section className="value-interview">
        <div className="value-guide">
          <span>
            <FlaskConical /> 7 天体验
          </span>
          <h2>问清楚，为什么回来</h2>
          <p>选一档报价，先听对方讲上一次经历，再问是否愿意付费。</p>
          <select
            aria-label="访谈报价"
            value={offer}
            onChange={(e) => change(Number(e.target.value))}
          >
            {tiers.map((s, i) => (
              <option value={i} key={s}>
                {s}　¥{money((valid ? model : plans)[i].price)} / 月
              </option>
            ))}
          </select>
          <small>
            同月价已问 {active.length} 人，明确愿付{' '}
            {active.filter((r) => r.intent === '是').length} 人
          </small>
        </div>
        <div className="value-questions">
          {copyFailed ? (
            <>
              <p>请长按文字，选择全选后复制。</p>
              <textarea
                readOnly
                rows={7}
                onFocus={(e) => e.target.select()}
                value={questions}
                aria-label="访谈问题"
              />
            </>
          ) : (
            <p>{questions}</p>
          )}
          <button onClick={copy}>
            <Copy />
            复制访谈问题
          </button>
          {!feedback && (
            <a href="#feedback">
              记录真实回答 <ArrowRight />
            </a>
          )}
        </div>
      </section>
      <small className="value-note">
        仅保存在当前浏览器。请用匿名编号，不填写姓名、账号或联系方式。
      </small>
      <dialog className="value-dialog" ref={dialog} aria-label="匿名反馈">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            save()
          }}
        >
          <div className="value-line">
            <h2>{original ? '更新反馈' : '记录反馈'}</h2>
            <button
              type="button"
              aria-label="关闭"
              onClick={() => dialog.current?.close()}
            >
              <X />
            </button>
          </div>
          <p>同一个人请沿用原编号。只记真实行为，未询问的金额留空。</p>
          <div className="value-fields">
            <label>
              匿名编号
              <input
                autoComplete="off"
                required
                maxLength={24}
                value={draft.code}
                onChange={(e) => edit({ ...draft, code: e.target.value })}
              />
            </label>
            <label>
              首次记录日
              <input
                type="date"
                required
                value={draft.date}
                onChange={(e) => edit({ ...draft, date: e.target.value })}
              />
            </label>
          </div>
          <div className="value-flags">
            {columns.map(([k, label]) => (
              <label key={k}>
                {label}
                <select
                  value={draft[k]}
                  onChange={(e) =>
                    edit({ ...draft, [k]: e.target.value as Row['intent'] })
                  }
                >
                  <option>待确认</option>
                  <option>是</option>
                  <option>否</option>
                </select>
              </label>
            ))}
          </div>
          <div className="value-fields">
            <label>
              询问月价（元）
              <input
                type="number"
                min="19.9"
                max="99999"
                step=".01"
                placeholder="未问价"
                value={draft.quote ?? ''}
                onChange={(e) =>
                  edit({
                    ...draft,
                    quote:
                      e.target.value === '' ? null : Number(e.target.value),
                  })
                }
              />
            </label>
            <label>
              首笔实收（元）
              <input
                type="number"
                min="0"
                max="999999"
                step=".01"
                placeholder="未付款填 0"
                value={draft.received ?? ''}
                onChange={(e) =>
                  edit({
                    ...draft,
                    received:
                      e.target.value === '' ? null : Number(e.target.value),
                  })
                }
              />
            </label>
          </div>
          <label>
            遇到的困难
            <textarea
              rows={2}
              maxLength={500}
              placeholder="在哪一步停下？当时怎么处理？"
              value={draft.block}
              onChange={(e) => edit({ ...draft, block: e.target.value })}
            />
          </label>
          <label>
            下一步建议
            <textarea
              rows={2}
              maxLength={500}
              placeholder="下次见面要观察什么，先改哪一处？"
              value={draft.next}
              onChange={(e) => edit({ ...draft, next: e.target.value })}
            />
          </label>
          {error && (
            <p role="alert" className="value-error">
              {error}
            </p>
          )}
          <button className="value-primary" type="submit">
            <Check />
            保存记录
          </button>
        </form>
      </dialog>
    </div>
  )
}
