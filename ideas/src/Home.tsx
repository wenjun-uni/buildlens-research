import { useRef, useState } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  ArrowLeftRight,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Columns2,
  BookOpenCheck,
  FlaskConical,
  LayoutGrid,
  List,
  SlidersHorizontal,
  ScanEye,
  X,
  Star,
  Check,
  FileSearch,
} from 'lucide-react'
import { seeds, seedId, toggle, pathOf, caseOf } from './model'
import labels from '../data/labels.zh-CN.json'
import type { DB, Update, Role, Case } from './types'
export const initialFilters = {
  q: '',
  category: '',
  income: '',
  list: false,
  show: false,
  slide: 0,
}
type Filters = typeof initialFilters
const order = [
  'hackertube',
  'genaipi',
  'geosports',
  'llm-wiki',
  'hackerbooks',
  'fly-pieter',
]
const topics = [
  '全部',
  '信息筛选',
  '企业服务',
  '内容增长',
  '知识管理',
  '商业变现',
]
const features = [
  {
    slug: 'fly-pieter',
    title: '17 天，真的赚了 100 万美元？',
    desc: '一款 AI 辅助开发的飞行游戏，年化收入和实际到账差多远？',
  },
  {
    slug: 'hackertube',
    title: '一句话就能做出视频网站？',
    desc: '顺着 Karpathy 的补充说明，找出两小时里由人完成的步骤。',
  },
  {
    slug: 'genaipi',
    title: '首单 1.5 万美元，靠什么？',
    desc: '从周末原型到首位客户，看看创始人自述的金额能证明什么。',
  },
]
const pitches: Record<string, string> = {
  hackertube: '只说了一句话，AI 就在两小时内做完了整个网站？',
  genaipi: '不会写代码，五天拿下 1.5 万美元首单？',
  geosports: '八小时写出产品，月入四万美元全靠订阅？',
  'llm-wiki': '把收藏交给 AI，就能建成可靠的知识库？',
  hackerbooks: '一本书被批评，也能登上推荐榜吗？',
  'fly-pieter': '17 天 100 万美元，真有这么多钱到账？',
}
type Props = {
  db: DB
  update: Update
  go: (p: string, edit?: string) => void
  begin: (s: string) => void
  f: Filters
  setF: (f: Filters) => void
  ids: string[]
  setIds: (ids: string[]) => void
  add: (id: string) => void
}
export function Home({
  db,
  update,
  go,
  begin,
  f,
  setF,
  ids,
  setIds,
  add,
}: Props) {
  const [quick, peek] = useState<Case>(),
    dialog = useRef<HTMLDialogElement>(null),
    start = useRef(0)
  const change = (v: Partial<Filters>) => setF({ ...f, ...v })
  const feature = features[f.slide],
    story = seeds.find((c) => c.slug === feature.slug)!
  const move = (n: number) =>
    change({ slide: (f.slide + n + features.length) % features.length })
  const results = order
    .map((s) => seeds.find((c) => c.slug === s)!)
    .filter(
      (c) =>
        (!f.income || !!c.metric === (f.income === 'yes')) &&
        (!f.category || c.category === f.category) &&
        [c.name, c.by, c.sections.stack.text, c.category, c.question, c.slug]
          .join(' ')
          .toLowerCase()
          .includes(f.q.trim().toLowerCase()),
    )
  const saved = (id: string) => db.bookmarks.some((b) => b.targetId === id)
  return (
    <main className="discover">
      <section
        aria-label="编辑精选"
        aria-roledescription="轮播图"
        className={'st-banner story-' + feature.slug}
        onTouchStart={(e) => (start.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          const d = e.changedTouches[0].clientX - start.current
          if (Math.abs(d) > 60) move(d < 0 ? 1 : -1)
        }}
      >
        <img
          className="st-sky"
          alt=""
          fetchPriority="high"
          key={feature.slug}
          src={'/art/' + (f.slide ? feature.slug : 'sky') + '.svg'}
        />
        <div className="st-caption" aria-live="polite" key={f.slide}>
          <span className="st-eyebrow">
            <Star size={14} strokeWidth={2} fill="currentColor" /> 编辑精选{' '}
            <i /> <em>0{f.slide + 1} / 03</em>
          </span>
          <h1>{story.name}</h1>
          <h2>{feature.title}</h2>
          <p>{feature.desc}</p>
          <button onClick={() => go(pathOf(seedId(story)))}>
            查看完整拆解 <ArrowRight size={16} />
          </button>
        </div>
        <div className="st-paging">
          <button aria-label="上一个精选项目" onClick={() => move(-1)}>
            <ChevronLeft size={19} />
          </button>
          <button aria-label="下一个精选项目" onClick={() => move(1)}>
            <ChevronRight size={19} />
          </button>
        </div>
      </section>
      <div className="st-section">
        <h2>
          探索项目 <span>{results.length}</span>
        </h2>
        <div className="st-tools">
          <button
            className="st-filter"
            aria-label="搜索与筛选"
            aria-expanded={f.show}
            onClick={() => change({ show: !f.show })}
          >
            <SlidersHorizontal size={16} />
            <span>筛选</span>
            {(f.q || f.income) && <i />}
          </button>
          <div className="st-switch">
            <button
              aria-label="卡片视图"
              aria-pressed={!f.list}
              onClick={() => change({ list: false })}
            >
              <LayoutGrid size={16} />
            </button>
            <button
              aria-label="列表视图"
              aria-pressed={f.list}
              onClick={() => change({ list: true })}
            >
              <List size={18} />
            </button>
          </div>
        </div>
      </div>
      <div className="st-chips" role="group" aria-label="项目类别">
        {topics.map((t, i) => (
          <button
            key={t}
            aria-pressed={f.category === (i ? t : '')}
            onClick={() => change({ category: i ? t : '' })}
          >
            {t}
          </button>
        ))}
      </div>
      {f.show && (
        <div className="st-filters">
          <input
            aria-label="搜索案例"
            type="search"
            placeholder="搜项目、创作者、技术…"
            value={f.q}
            onChange={(e) => change({ q: e.target.value })}
          />
          <select
            aria-label="主题"
            value={f.category}
            onChange={(e) => change({ category: e.target.value })}
          >
            <option value="">所有主题</option>
            {topics.slice(1).map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
          <select
            aria-label="收入线索"
            value={f.income}
            onChange={(e) => change({ income: e.target.value })}
          >
            <option value="">收入线索</option>
            <option value="yes">含金额说法</option>
            <option value="no">未披露金额</option>
          </select>
          <button onClick={() => change({ q: '', category: '', income: '' })}>
            清空
          </button>
        </div>
      )}
      <div className={'cards st-cards' + (f.list ? ' st-list' : '')}>
        {results.map((c) => {
          const id = seedId(c),
            marked = saved(id),
            selected = ids.includes(id)
          return (
            <article key={id} className={selected ? 'st-selected' : ''}>
              <a
                id={'open-' + c.slug}
                href={pathOf(id)}
                onClick={(e) => {
                  if (!e.metaKey && !e.ctrlKey) {
                    e.preventDefault()
                    go(pathOf(id))
                  }
                }}
              >
                <div className="st-cover">
                  <img src={'/art/' + c.slug + '.svg'} alt="" />
                </div>
                <div className="st-info">
                  <div>
                    <strong>{c.name}</strong>
                    <span>{c.category}</span>
                  </div>
                  <h3>{pitches[c.slug]}</h3>
                  <small>
                    {c.by} <b>·</b> {c.sources.length} 条来源
                  </small>
                </div>
              </a>
              <button
                className="mark"
                aria-pressed={marked}
                aria-label={(marked ? '取消收藏 ' : '收藏 ') + c.name}
                onClick={() => update((d) => toggle(d, id))}
              >
                <Bookmark size={17} fill={marked ? 'currentColor' : 'none'} />
              </button>
              <div className="st-foot">
                <button
                  aria-label={'速览 ' + c.name}
                  onClick={() => {
                    peek(c)
                    dialog.current?.showModal()
                  }}
                >
                  <ScanEye size={16} />
                  速览
                </button>
                <button
                  aria-pressed={selected}
                  aria-label={(selected ? '移出对比 ' : '加入对比 ') + c.name}
                  onClick={() => add(id)}
                >
                  {selected ? <Check size={16} /> : <Columns2 size={16} />}
                  {selected ? '已加入' : '对比'}
                </button>
              </div>
            </article>
          )
        })}
      </div>
      {!results.length && (
        <div className="panel empty">
          <FileSearch size={30} />
          <p>没找到符合条件的案例，可以把这条线索带入研究台。</p>
          <button onClick={() => begin(f.q)}>
            带到研究页 <ArrowRight size={16} />
          </button>
        </div>
      )}
      <div className="st-role">
        <span>想先做什么？</span>
        {(Object.keys(labels.roles) as Role[]).map((r) => (
          <button
            key={r}
            aria-pressed={r === db.role}
            onClick={() =>
              update((d) => {
                d.role = r
              })
            }
          >
            {labels.roles[r]}
          </button>
        ))}
        <button onClick={() => go('/lab')}>
          去实验室 <ArrowUpRight size={14} />
        </button>
      </div>
      {!!ids.length && (
        <div className="st-tray" aria-label="对比栏">
          <ArrowLeftRight size={18} />
          <span>已选 {ids.length} / 3</span>
          {ids.map((id) => (
            <button
              aria-label={'移除 ' + caseOf(db, id)?.name}
              key={id}
              onClick={() => add(id)}
            >
              {caseOf(db, id)?.name}
              <X size={13} />
            </button>
          ))}
          <button className="st-compare" onClick={() => go('/compare')}>
            {ids.length > 1 ? '开始对比' : '选对比项目'}
            <ArrowRight size={15} />
          </button>
          <button aria-label="清空对比栏" onClick={() => setIds([])}>
            <X size={17} />
          </button>
        </div>
      )}
      <dialog
        className="st-quick"
        aria-label="项目速览"
        ref={dialog}
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current.close()
        }}
      >
        {quick && (
          <section>
            <img src={'/art/' + quick.slug + '.svg'} alt="" />
            <button
              className="st-close"
              aria-label="关闭速览"
              onClick={() => dialog.current?.close()}
            >
              <X size={18} />
            </button>
            <div>
              <small>
                {quick.name} · {quick.by}
              </small>
              <h2>{quick.question}</h2>
              <p>{quick.verdict.text}</p>
              <button
                className="st-source"
                onClick={() => go('/evidence', seedId(quick))}
              >
                <BookOpenCheck size={16} />
                核对 {quick.sources.length} 条来源 <ArrowUpRight size={15} />
              </button>
              <div className="st-idea">
                <strong>
                  <FlaskConical size={17} />
                  {labels.roles[db.role]}
                </strong>
                <p>{quick.experiments[db.role].action}</p>
                <button onClick={() => go('/lab', seedId(quick))}>
                  去做实验 <ArrowRight size={15} />
                </button>
              </div>
              <div className="row">
                <button onClick={() => add(seedId(quick))}>
                  <Columns2 size={16} />
                  {ids.includes(seedId(quick)) ? '移出对比' : '加入对比'}
                </button>
                <button
                  className="primary"
                  onClick={() => go(pathOf(seedId(quick)))}
                >
                  查看完整拆解 <ArrowRight size={16} />
                </button>
              </div>
            </div>
          </section>
        )}
      </dialog>
    </main>
  )
}
