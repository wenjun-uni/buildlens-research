import { guest } from './guest'
import { useMemo, useState } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  ChevronRight,
  Radio,
  Search,
  Shuffle,
  MessagesSquare,
  Calculator,
  NotebookPen,
  Scale,
  Orbit,
  BookMarked,
  ArrowUp,
} from 'lucide-react'
import { pretty, empty, type Ask, type Item } from './match'
import { type Actions, Row, Star, Link, CopyButton } from './UI'
import { searchTerms } from './library'
import type { Study } from './plan'

type Props = { rows: Item[]; a: Actions; edit: (x: Ask) => void }
const sectors: [string, RegExp][] = [
  [
    '第一个客户',
    /(?<![-a-z])first (?:[\d,]+ )?(?:paying )?(?:customers?|users?|clients?|sales?)\b(?! (?:interface|research))|customer acquisition|冷启动|首批客户|第一批客户|寻找潜在客户/i,
  ],
  [
    '独立开发',
    /indie (?:hacker|dev)|side project|solopreneur|bootstrapp|独立开发|副业/i,
  ],
  ['电商零售', /e-?commerce|shopify|电商|网店|零售|库存|inventory/i],
  [
    '工作协作',
    /meeting|team collaboration|slack |remote work|会议|团队协作|远程办公/i,
  ],
  [
    '教育学习',
    /tutor|spaced repetition|teach|learning (?:app|a language)|课堂|语言学习|教师|辅导/i,
  ],
  ['内容创作', /podcast|youtube|video edit|视频剪辑|短视频|播客|内容创作/i],
  ['财务票据', /invoice|expense track|bookkeep|accounting|发票|对账|记账/i],
  ['旅行出行', /travel|itinerar|tourism|flight |旅行|航班|旅游/i],
  ['餐饮服务', /restaurant|food delivery|bakery|catering|餐厅|餐饮|外卖/i],
  [
    '农业种植',
    /\bfarm(ing|er|s)?\b|agricultur|garden|irrigat|plant care|农业|农场|园艺|种植/i,
  ],
  ['求职招聘', /job search|resume|job hunt|recruit|招聘|简历|面试/i],
  [
    '设计工具',
    /figma|graphic design|typography|design (?:tool|system)|字体|排版|界面设计/i,
  ],
]
function buckets(rows: Item[], sector: number) {
  const re = sectors[sector][1]
  const hits = rows.filter(
    (v) => re.test(v.name) || (v.desc !== v.name && re.test(v.desc)),
  )
  return {
    voices: hits.filter((v) => v.kind === 'voice'),
    projects: hits.filter((v) => ['case', 'show'].includes(v.kind)),
    refs: hits.filter((v) => !['case', 'show', 'voice'].includes(v.kind)),
    groups: new Set(hits.map((v) => v.group)).size,
  }
}
export function Radar({
  rows,
  a,
  edit,
  compact = false,
}: { compact?: boolean } & Props) {
  const [sector, set] = useState(0),
    [offset, next] = useState(0)
  const data = useMemo(() => buckets(rows, sector), [rows, sector])
  const topic = sectors[sector][0]
  const selected = (v: Item[], n: number) =>
    v.length <= n
      ? v
      : Array.from({ length: n }, (_, i) => v[(offset * n + i) % v.length])
  return (
    <section className={'radar' + (compact ? ' in-home' : '')}>
      <div className="flex spread">
        <div>
          {!compact && <span className="eyebrow">DISCOVERY</span>}
          {compact ? <h2>机会雷达</h2> : <h1>机会雷达</h1>}
        </div>
        <div className="flex">
          <button className="subtle" onClick={() => next(offset + 1)}>
            <Shuffle />
            换些线索
          </button>
          {compact && (
            <a className="quietlink" href="#radar">
              展开雷达 <ArrowRight />
            </a>
          )}
        </div>
      </div>
      <p>
        把同一主题下的真实提问和产品放在一起看。收录量仅代表资料多少，无法说明市场大小。
      </p>
      <div className="sector-list">
        {sectors.map(([label], i) => (
          <button
            key={label}
            aria-pressed={sector === i}
            onClick={() => {
              set(i)
              next(0)
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="radar-compare">
        <div className="frequency">
          <span className="sweep">
            <Radio />
          </span>
          <strong>{topic}</strong>
          <small>来自 {data.groups} 个来源分组</small>
          {(
            [
              ['社区提问', data.voices],
              ['产品与发布', data.projects],
              ['工具与资料', data.refs],
            ] as [string, Item[]][]
          ).map(([label, hits]) => (
            <div key={label} className="r-bar">
              <div className="flex spread">
                {label}
                <b>{pretty(hits.length)}</b>
              </div>
              <div>
                <i
                  style={{
                    width:
                      (100 * hits.length) /
                        Math.max(
                          1,
                          data.voices.length,
                          data.refs.length,
                          data.projects.length,
                        ) +
                      '%',
                  }}
                />
              </div>
            </div>
          ))}
        </div>
        {(
          [
            ['大家在问什么', data.voices],
            ['已有产品怎么做', data.projects],
          ] as [string, Item[]][]
        ).map(([label, hits], i) => (
          <div className="r-list" key={label}>
            <h3>{label}</h3>
            {!hits.length && <p>当前主题暂未收录此类线索。</p>}
            {selected(hits, compact ? 2 : 5).map((v) => (
              <div className="r-entry" key={v.id}>
                <button onClick={() => a.open(v)}>
                  {v.name}
                  {i && v.desc !== v.name ? ' · ' + v.desc : ''}
                </button>
                <div className="flex spread">
                  <Link url={v.url}>{v.group}</Link>
                  {i ? (
                    <button className="subtle" onClick={() => a.pin(v)}>
                      {a.shelf.some((s) => s.id === v.id)
                        ? '移除参考'
                        : '加入参考'}
                    </button>
                  ) : (
                    <button
                      className="subtle"
                      onClick={() => edit({ ...empty, pain: v.name })}
                    >
                      研究这个问题 <ArrowUpRight />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>
      {!compact && !!data.refs.length && (
        <div className="r-refs">
          <h2>同主题的工具与资料</h2>
          {selected(data.refs, 5).map((v) => (
            <Row key={v.id} v={v} a={a} />
          ))}
        </div>
      )}
    </section>
  )
}
export function Voices({ rows, a, edit }: Props) {
  const [q, query] = useState(''),
    [at, set] = useState(0),
    [category, filter] = useState('')
  const items = useMemo(
    () =>
      rows
        .filter((v) => v.kind === 'voice')
        .sort((a, b) => (b.batch || '').localeCompare(a.batch || '')),
    [rows],
  )
  const cats = useMemo(
    () => [...new Set(items.map((v) => v.category))],
    [items],
  )
  const found = useMemo(
    () =>
      items
        .filter(searchTerms(q))
        .filter((v) => !category || v.category === category),
    [q, category, items],
  )
  return (
    <section className="voices">
      <div className="heading">
        <div>
          <span className="eyebrow">COMMUNITY</span>
          <h1>
            需求现场 <em>{pretty(items.length)}</em>
          </h1>
          <p>
            从社区原话出发，了解别人遇到了什么。每条提问只代表发帖人的经历，点击原文查看讨论。
          </p>
        </div>
        <button
          className="secondary"
          disabled={found.length <= 12}
          onClick={() =>
            set(
              ((Math.floor(at / 12) +
                1 +
                Math.floor(
                  Math.random() * (Math.ceil(found.length / 12) - 1),
                )) %
                Math.ceil(found.length / 12)) *
                12,
            )
          }
        >
          <Shuffle />
          随机看看
        </button>
      </div>
      <div className="filters flex">
        <label className="search-field">
          <Search />
          <input
            value={q}
            placeholder="搜索提问，如 first customer、freelance"
            onChange={(e) => {
              query(e.target.value)
              set(0)
            }}
          />
        </label>
        <select
          value={category}
          onChange={(e) => {
            filter(e.target.value)
            set(0)
          }}
          aria-label="按主题筛选"
        >
          <option value="">全部主题</option>
          {cats.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </div>
      <div className="v-feed">
        {found.slice(at, at + 12).map((v) => (
          <article key={v.id}>
            <div className="flex spread">
              <small>
                {v.category}　·　{v.batch}
              </small>
              <Star a={a} v={v} />
            </div>
            <button className="v-question" onClick={() => a.open(v)}>
              {v.name}
            </button>
            <div className="flex spread">
              <Link url={v.url}>{v.source}</Link>
              <button
                className="subtle"
                onClick={() => edit({ ...empty, pain: v.name })}
              >
                带入研究 <ArrowUpRight />
              </button>
            </div>
          </article>
        ))}
      </div>
      {!found.length ? (
        <div className="void">
          没找到对应的提问，可以试试更短的词或英文关键词。
        </div>
      ) : (
        <div className="flex spread v-bottom">
          <button
            className="secondary"
            disabled={!at}
            onClick={() => {
              set(Math.max(at - 12, 0))
              scrollTo(0, 0)
            }}
          >
            上一页
          </button>
          {at + 1}–{Math.min(at + 12, found.length)} / {pretty(found.length)}
          <button
            className="secondary"
            disabled={at + 12 >= found.length}
            onClick={() => {
              set(at + 12)
              scrollTo(0, 0)
            }}
          >
            下一页
          </button>
        </div>
      )}
    </section>
  )
}
export function PricingTool({ books }: { books: Study[] }) {
  const [v, change] = useState(['99', '50', '60', '5', '199', '20']),
    [record, pick] = useState('')
  const [p, m, h, c, f, n] = v.map((x) => Number(x))
  const unit = c + (m * h) / 60,
    margin = Number((p - unit).toFixed(10)),
    net = Number((margin * n - f).toFixed(8))
  const fmt = (x: number) =>
    '¥' +
    x.toLocaleString('zh-CN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  const ok =
    v.every((x) => x.trim() && Number.isFinite(+x) && +x >= 0 && +x <= 1e6) &&
    Number.isInteger(n)
  const round = (x: number) => Math.ceil(x * 100 - 1e-8) / 100
  const outcome =
    '每单结余 ' +
    fmt(margin) +
    '，每月 ' +
    n +
    ' 单后预计结余 ' +
    fmt(net) +
    '。' +
    (margin > 0
      ? '每月至少 ' + Math.ceil(f / margin - 1e-9) + ' 单覆盖固定成本。'
      : '当前单价无法产生正结余。')
  return (
    <section className="price-tool">
      <div className="heading">
        <div>
          <span className="eyebrow">UNIT ECONOMICS</span>
          <h1>报价试算</h1>
          <p>
            把你的时间也算进成本，看看接这单值不值。默认数字仅供试算，未计税费和退款。
          </p>
        </div>
      </div>
      <div className="price-grid">
        <div className="estimate">
          <h2>一单要花多少钱</h2>
          {books.length > 0 && (
            <select
              aria-label="带入研究数据"
              value={record}
              onChange={(e) => {
                const b = books.find((b) => b.id === e.target.value)
                if (b) {
                  pick(b.id)
                  change([
                    String(b.price),
                    String(b.minutes),
                    String(b.rate),
                    String(b.cost),
                    v[4],
                    v[5],
                  ])
                }
              }}
            >
              <option value="" disabled>
                带入已有研究中的单价与成本
              </option>
              {books.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.input.pain.slice(0, 45)}
                </option>
              ))}
            </select>
          )}
          <div className="v-fields">
            {[
              '每单报价（元）',
              '每单耗时（分钟）',
              '你的时薪（元）',
              '每单额外支出（元）',
              '每月固定成本（元）',
              '每月订单数（单）',
            ].map((name, i) => (
              <label key={name}>
                {name}
                <input
                  type="number"
                  min={0}
                  max="1000000"
                  step={i === 5 ? 1 : 'any'}
                  value={v[i]}
                  onChange={(e) => {
                    pick('')
                    change(v.map((x, j) => (j === i ? e.target.value : x)))
                  }}
                />
              </label>
            ))}
          </div>
          <p>
            额外支出可填模型调用、平台抽成和材料费。每月固定成本可填服务器、软件订阅等。
          </p>
        </div>
        <div className="estimate result" aria-live="polite">
          {ok ? (
            <>
              <small>每月预计结余</small>
              <strong className={net < 0 ? 'negative' : ''}>{fmt(net)}</strong>
              {[
                ['每单成本（含时间）', fmt(unit)],
                ['每单结余', fmt(margin)],
                [
                  '覆盖固定成本所需单量',
                  margin > 0
                    ? Math.ceil(f / margin - 1e-9) + ' 单'
                    : f === 0 && margin === 0
                      ? '已持平'
                      : '当前单价无法覆盖',
                ],
                [
                  '按预计单量保本的最低单价',
                  n ? fmt(round(unit + f / n)) : '请填写订单量',
                ],
              ].map(([k, val]) => (
                <div className="flex spread" key={k}>
                  <span>{k}</span>
                  <b>{val}</b>
                </div>
              ))}
              <CopyButton
                text={
                  '每单报价 ' +
                  fmt(p) +
                  '，每单耗时 ' +
                  m +
                  ' 分钟，时薪 ' +
                  fmt(h) +
                  '，每单额外支出 ' +
                  fmt(c) +
                  '，每月固定成本 ' +
                  fmt(f) +
                  '。' +
                  outcome
                }
              >
                复制试算结果
              </CopyButton>
            </>
          ) : (
            <p>请填完所有数字。订单数用整数，每项在 0 到 100 万之间。</p>
          )}
        </div>
      </div>
    </section>
  )
}
export function Pathways() {
  return (
    <>
      <section className="paths">
        <h2>从这里继续探索</h2>
        <div>
          {(
            [
              ['voices', '需求现场', '从真实提问找需求', MessagesSquare],
              ['pains', '痛点本', '记下今天碰到的问题', NotebookPen],
              ['cost', '报价试算', '算出保本的最低价格', Calculator],
              ['saved', '我的收藏', '把找到的资料带回研究', BookMarked],
            ] as const
          ).map(([key, name, tip, I]) => (
            <a href={'#' + key} key={key}>
              <I />
              <strong>{name}</strong>
              <small>{tip}</small>
              <ChevronRight />
            </a>
          ))}
        </div>
      </section>
      <footer className="flex spread astro-end">
        <span>BuildLens</span>
        <div className="flex">
          {!guest && (
            <>
              <a href="#pricing">会员方案</a>
              <a href="#feedback">用户反馈</a>
            </>
          )}
          <button
            onClick={() =>
              scrollTo({
                top: 0,
                behavior: matchMedia('(prefers-reduced-motion: reduce)').matches
                  ? 'instant'
                  : 'smooth',
              })
            }
          >
            返回顶部 <ArrowUp />
          </button>
        </div>
      </footer>
    </>
  )
}
