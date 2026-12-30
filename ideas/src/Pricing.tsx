import { useId, useRef, useState } from 'react'
import {
  ArrowDown,
  ArrowRight,
  Calculator,
  Check,
  ChevronDown,
  Layers3,
  Minus,
  Plus,
  Rocket,
  Sprout,
  X,
} from 'lucide-react'
import './pricing.css'

const tasks = [
  { name: '梳理痛点', points: 2, result: '把一件麻烦事拆成客户、场景和需求。' },
  {
    name: '联网核查',
    points: 8,
    result: '搜集公开资料，标出原始出处和证据缺口。',
  },
  {
    name: '制定方案',
    points: 10,
    result: '拟定第一份交付物、报价假设和验证步骤。',
  },
]
const cycle = tasks.reduce((sum, task) => sum + task.points, 0)
const free = 40
const plans = [
  {
    name: '基础版',
    price: '19.9',
    limit: 200,
    icon: Sprout,
    use: '利用业余时间，试出第一个方向。',
    example: '先找 5 位潜在客户聊聊，按他们的反馈改两版方案。',
  },
  {
    name: '进阶版',
    price: '99',
    limit: 1200,
    icon: Layers3,
    use: '比较多个方向，反复验证客户需求。',
    example: '每周筛选不同人群的需求，比较客户对不同报价和交付方式的反馈。',
  },
  {
    name: '专业版',
    price: '299',
    limit: 4000,
    icon: Rocket,
    use: '为不同客户持续研究，准备多份提案。',
    example:
      '针对多个细分市场分别梳理痛点、核查来源，再为每个客户准备不同的试做方案。',
  },
]
type Plan = (typeof plans)[number]
const fmt = (n: number) => n.toLocaleString('zh-CN')
const ceiling = plans[plans.length - 1].limit
const maxCount = 9999

function Journey() {
  const id = useId()
  return (
    <svg
      className="bp-landscape"
      viewBox="0 0 455 144"
      preserveAspectRatio="xMaxYMax meet"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={id + '-sky'}>
          <stop stopColor="#fff0d3" />
          <stop offset=".48" stopColor="#fcdbac" />
          <stop offset="1" stopColor="#83c9c3" />
        </linearGradient>
        <linearGradient id={id + '-light'}>
          <stop stopColor="#fff0d3" />
          <stop offset=".36" stopColor="#fff0d3" stopOpacity="0" />
        </linearGradient>
        <g id={id + '-tree'} fill="#124741">
          <path d="m0 0-6 17h3l-6 12h5l-7 13h22L4 29h5L3 17h3Z" />
        </g>
      </defs>
      <path fill={'url(#' + id + '-sky)'} d="M0 0h455v144H0z" />
      <circle fill="#fff4cd" cx="291" cy="59" r="41" />
      <path
        fill="#fff4df"
        d="M236 60q6-8 19-7c9-12 26-12 34 0q13-1 20 7Zm104-39q7-8 15-6c11-17 30-16 40 0q10-4 19 6ZM48 78q10-9 29-7 14-26 38-10 13-3 21 9 14-3 24 8Z"
      />
      <path
        fill="#92bcac"
        d="m0 115 112-26 40 14 47-34 23 9 30-24 11 12 10 4 23 20 40-21 92 2 27 50v23H0Z"
      />
      <path fill="#f7edcf" d="m222 78 30-24 11 12 10 4 8 7-25-10-4 5-4-8Z" />
      <path
        fill="#57978b"
        d="m0 144 164-36 29-20 21 9 20-6 36 12 39-18 19-23 10-3 16-17 31 29 16-6 54 16v63Z"
      />
      <path
        fill="#fff5df"
        d="m308 85 20-23 10-3 16-17 31 29-18-6-9-9-3 11-5-4-7 9-2-6-11 3Z"
      />
      <path
        fill="#357a72"
        d="m0 144 154-29 49-19 56 22 52-7 43-30 23 6 32-28 46-22v107Z"
      />
      <path
        fill="#1f6058"
        d="m0 144 129-24 41-18 57 17 37 7 36-1 65-24 45-20 45-17v80Z"
      />
      <path
        fill="#fff0cd"
        d="M241 144c16-9 100-10 58-19l-17-4q-17-4 26-9-28 5-18 8c31 8 70 7 24 20l-10 4Z"
      />
      <path fill="#164e46" d="m324 144 31-7 100-42v49Z" />
      {[
        [355, 115, 0.57],
        [367, 102, 0.8],
        [395, 97, 0.85],
        [409, 71, 1.4],
        [422, 83, 1],
        [437, 59, 1.6],
        [451, 47, 1.7],
      ].map(([x, y, k]) => (
        <use
          key={x}
          href={'#' + id + '-tree'}
          transform={'translate(' + x + ' ' + y + ') scale(' + k + ')'}
        />
      ))}
      <path
        fill="none"
        stroke="#a86438"
        strokeWidth="1.7"
        strokeDasharray="4.5 5"
        d="M46 109c82-11 132-39 101-61s-62 40 9 35q39-2 69-30"
      />
      <g transform="translate(193 23) rotate(-8)">
        <path fill="#d23811" d="m0 24 27 8 43-23-42 32-2 15 15-12L83 4Z" />
        <path fill="#ff722b" d="M0 24 84 4 27 34Z" />
        <path fill="#ad3612" d="m27 34-1 22 12-19L84 4Z" />
        <path fill="#f14b1c" d="M32 40 84 4 62 55Z" />
        <path fill="#ffc581" d="m32 40 52-36-56 31Z" />
      </g>
      <path fill={'url(#' + id + '-light)'} d="M0 0h455v144H0z" />
    </svg>
  )
}

export function Pricing({ go }: { go: (p: string) => void }) {
  const [counts, setCounts] = useState(['4', '4', '4'])
  const [selected, choose] = useState<Plan>(plans[0])
  const sheet = useRef<HTMLDialogElement>(null)
  const calc = useRef<HTMLHeadingElement>(null)
  const total = tasks.reduce(
    (sum, t, idx) => sum + t.points * Number(counts[idx]),
    0,
  )
  const match = total > 0 ? plans.find((p) => p.limit >= total) : undefined
  const surplus = match ? match.limit - total : total - ceiling
  const next = total ? '/plan' : '/ideas'
  const projected = !total
    ? '只浏览，先不用订阅'
    : match
      ? match.name + '够用'
      : '超过专业版额度'
  function change(idx: number, value: string) {
    if (!/^\d*$/.test(value)) return
    setCounts((old) =>
      old.map((n, i) =>
        idx !== i
          ? n
          : value === ''
            ? ''
            : String(Math.min(maxCount, Number(value))),
      ),
    )
  }
  function inspect(plan: Plan) {
    choose(plan)
    sheet.current?.showModal()
  }
  function calculate() {
    sheet.current?.close()
    calc.current?.scrollIntoView({ block: 'start' })
    calc.current?.focus({ preventScroll: true })
  }
  return (
    <main className="bp-price">
      <div className="bp-header">
        <div>
          <h1>
            订阅方案 <span>定价预览</span>
          </h1>
          <p>先看看每月想验证多少个点子。试用和购买均未开放，试算不会扣费。</p>
        </div>
        <button className="bp-calc-link" onClick={calculate}>
          <Calculator size={17} />
          算算我的用量 <ArrowDown size={14} />
        </button>
      </div>
      <section className="bp-trial">
        <Journey />
        <div>
          <h2>免费体验 7 天</h2>
          <p>
            每位新用户限一次，共 {free} 积分，够完整试做 {free / cycle}{' '}
            轮。到期不自动扣费。
          </p>
          <button onClick={() => go('/ideas')}>
            先看全球灵感 <ArrowRight size={16} />
          </button>
        </div>
      </section>
      <div className="bp-tiers">
        {plans.map((plan) => {
          const Icon = plan.icon,
            recommended = plan === match
          return (
            <article key={plan.name} className={recommended ? 'bp-fit' : ''}>
              <div className="bp-name">
                <span className="bp-symbol">
                  <Icon size={20} strokeWidth={1.9} />
                </span>
                <h2>{plan.name}</h2>
                {recommended && (
                  <span className="bp-fit-label">
                    <Check size={13} strokeWidth={2.3} />
                    符合试算
                  </span>
                )}
              </div>
              <p>{plan.use}</p>
              <div className="bp-amount">
                <b>
                  <span>¥</span>
                  {plan.price}
                </b>
                <span>/ 月</span>
              </div>
              <div className="bp-capacity">
                <b>{fmt(plan.limit)}</b> 积分 / 月 <i /> 可完整试做{' '}
                <b>{plan.limit / cycle}</b> 轮
              </div>
              <button
                aria-label={'查看' + plan.name + '详情'}
                onClick={() => inspect(plan)}
              >
                查看方案 <ArrowRight size={16} />
              </button>
            </article>
          )
        })}
      </div>
      <section className="bp-estimate">
        <div className="bp-intro">
          <h2 tabIndex={-1} ref={calc}>
            每月用量试算
          </h2>
          <p>三项任务各做一次算一轮，共 {cycle} 积分。可以只选需要的任务。</p>
        </div>
        <div className="bp-interactive">
          <div className="bp-inputs">
            <div className="bp-presets" role="group" aria-label="每月试做轮数">
              {[4, 20, 100].map((n) => (
                <button
                  key={n}
                  aria-pressed={counts.every((c) => Number(c) === n)}
                  onClick={() => setCounts(tasks.map(() => String(n)))}
                >
                  {n} 轮
                </button>
              ))}
              <button onClick={() => setCounts(tasks.map(() => '0'))}>
                清零
              </button>
            </div>
            {tasks.map(({ name, points }, i) => {
              const n = Number(counts[i])
              return (
                <div key={name} className="bp-task">
                  <div>
                    <b>{name}</b>
                    <small>{points} 积分 / 次</small>
                  </div>
                  <div className="bp-counter">
                    <button
                      aria-label={name + '减一次'}
                      disabled={!n}
                      onClick={() => change(i, String(n - 1))}
                    >
                      <Minus size={14} />
                    </button>
                    <input
                      type="text"
                      aria-label={name + '每月次数'}
                      inputMode="numeric"
                      pattern="[0-9]*"
                      value={counts[i]}
                      onFocus={(e) => e.target.select()}
                      onBlur={() => {
                        if (!counts[i]) change(i, '0')
                      }}
                      onChange={(e) => change(i, e.target.value)}
                    />
                    <button
                      aria-label={name + '加一次'}
                      disabled={n >= maxCount}
                      onClick={() => change(i, String(n + 1))}
                    >
                      <Plus size={14} />
                    </button>
                  </div>
                  <span>{fmt(n * points)} 分</span>
                </div>
              )
            })}
          </div>
          <div className="bp-result">
            <div aria-live="polite" aria-atomic="true">
              <small>预计每月需要</small>
              <div className="bp-total">
                <b>{fmt(total)}</b> 积分
              </div>
              <div className="bp-meter" aria-hidden="true">
                <i
                  style={{
                    width:
                      Math.min(100, (total / (match?.limit ?? ceiling)) * 100) +
                      '%',
                  }}
                />
              </div>
              <h3>{projected}</h3>
              <p>
                {!total
                  ? '浏览来源、记录痛点、手动做实验都不计积分。'
                  : match
                    ? '¥' +
                      match.price +
                      ' / 月，按这个用量还可安排 ' +
                      fmt(surplus) +
                      ' 积分。'
                    : '每月还差 ' + fmt(surplus) + ' 积分，请减少任务次数。'}
              </p>
            </div>
            <button onClick={() => go(next)}>
              {total ? '试着做一份方案' : '先去找个点子'}
              <ArrowRight size={16} />
            </button>
          </div>
        </div>
      </section>
      <div className="bp-help">
        <details>
          <summary>
            积分怎么算？
            <ChevronDown size={17} />
          </summary>
          <p>
            拟按成功完成的 AI
            任务计分。你可以提前看到每次所需积分，确认后再执行。手动浏览、收藏和记录不消耗积分。录音转写和其他模型的价格另行确定。
          </p>
        </details>
        <details>
          <summary>
            试用期结束或积分用完怎么办？
            <ChevronDown size={17} />
          </summary>
          <p>
            拟在试用结束或积分不足时暂停消耗积分的任务，已保存的内容仍可查看。月付积分在新计费周期重置，剩余积分不结转，不自动购买额外用量。
          </p>
        </details>
        <details>
          <summary>
            现在能体验什么？
            <ChevronDown size={17} />
          </summary>
          <p>
            目前可浏览全球灵感，把自己的问题带入方案，再找真实客户验证。此页只展示拟议价格与用量，没有发放积分、开通会员或收取费用。方案中的定价与需求仍需要验证。
          </p>
        </details>
      </div>
      <dialog
        className="bp-sheet"
        ref={sheet}
        aria-labelledby="bp-sheet-title"
        onClick={(e) => {
          if (e.target === sheet.current) sheet.current?.close()
        }}
      >
        <section>
          <div className="bp-sheet-top">
            <h2 id="bp-sheet-title">{selected.name} · 方案预览</h2>
            <button
              aria-label="关闭方案详情"
              onClick={() => sheet.current?.close()}
            >
              <X size={18} />
            </button>
          </div>
          <p>{selected.example}</p>
          <div className="bp-summary">
            <b>¥{selected.price} / 月</b>
            <span>
              {fmt(selected.limit)} 积分，可完整试做 {selected.limit / cycle} 轮
            </span>
          </div>
          <h3>如果只做一类任务</h3>
          <p>以下三项共用同一份月度积分，次数不能相加。</p>
          {tasks.map((t) => (
            <div className="bp-line" key={t.name}>
              <div>
                <b>{t.name}</b>
                <small>{t.result}</small>
              </div>
              <span>最多 {fmt(Math.floor(selected.limit / t.points))} 次</span>
            </div>
          ))}
          <div className="bp-sheet-actions">
            <button onClick={calculate}>按我的用量算</button>
            <button
              onClick={() => {
                sheet.current?.close()
                go('/plan')
              }}
            >
              去做方案 <ArrowRight size={15} />
            </button>
          </div>
        </section>
      </dialog>
    </main>
  )
}
