import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Menu,
  ShieldCheck,
  MoreHorizontal,
  Radar as RadarIcon,
  Calculator,
  MessagesSquare,
  ArrowDownToLine,
  ArrowRight,
  ArrowUpRight,
  ArrowUp,
  BookOpen,
  Bookmark,
  CalendarCheck2,
  ChartNoAxesColumn,
  Check,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  Clock3,
  Compass,
  Database,
  Download,
  Feather,
  FileStack,
  Files,
  Globe2,
  History,
  Inbox,
  Layers,
  LibraryBig,
  Lightbulb,
  Loader2,
  MessageSquareText,
  Mic,
  NotebookPen,
  PanelsTopLeft,
  PenLine,
  Plus,
  Radio,
  Search,
  Settings2,
  SlidersHorizontal,
  Sparkles,
  SquarePen,
  Trash2,
  Upload,
  X,
  Zap,
} from 'lucide-react'
import { z } from 'zod'
import {
  intent,
  empty,
  examples,
  post,
  pretty,
  rank,
  type Item,
  type Ask,
  type Ref,
} from './match'
import { assemble, studyReport, type Study } from './plan'
import { opportunityPlan } from './opportunitySchema'
import { containsKey, saveFile } from './utils'
import { type Actions, Link, Modal, Detail, Row, date } from './UI'
import { Hub } from './Hubs'
import { Carousel } from './Carousel'
import { Lens } from './Lens'
import { Radar, Voices, PricingTool, Pathways } from './Explore'
import {
  contextForStudy,
  loadCatalog,
  compareLibrary,
  uniqueRefs,
  searchTerms,
} from './library'
import { Report } from './Report'
import { Pains, type Pain } from './Pains'
import { Value } from './Value'
import { Voice } from './Voice'
import { Connect, type Auth } from './Connect'

import './style.css'
import './edition.css'
import { gateRefs } from './evidenceGate'
import { offlineReason, localDraft } from './localDraft'
import { LocalShelf } from './ManualShelf'
import { Matches } from './Matches'
import './cosmos.css'
import { guest, GuestAccess, guestError, useGuestAccess } from './guest'
import './guest.css'
import './mobile.css'
import './mobile-hubs.css'
import './mobile-deck.css'
import './mobile-report.css'

const ledger = guest ? 'bl-guest-atlas-v2' : 'bl-atlas-v2'
const fresh = {
  pains: [] as Pain[],
  books: [] as Study[],
  clips: [] as Item[],
  marked: [] as string[],
  extras: [] as Item[],
}
type Library = typeof fresh
const line = z.string().max(18000)
const link = z
  .string()
  .url()
  .refine(
    (s) =>
      /^https:\/\//i.test(s) && !new URL(s).username && !new URL(s).password,
  )
const row = z.object({
  id: line,
  name: line,
  url: link,
  source: line,
  desc: line,
  category: line,
  kind: line,
  group: line,
  region: line.optional(),
  topic: line.optional(),
  tags: line.optional(),
  lesson: line.optional(),
  model: line.optional(),
  limit: line.optional(),
  site: link.optional(),
  proof: link.optional(),
  batch: line.optional(),
  status: line.optional(),
  web: z.boolean().optional(),
  grade: z.enum(['manual', 'direct', 'adjacent']).optional(),
  quote: line.optional(),
})
const text = z.object({
  pain: z.string().min(1).max(1200),
  who: z.string().max(300),
  res: z.string().max(600),
})
const meta = { id: z.uuid(), created: z.iso.datetime() }
const valid = z.object({
  marked: z.array(line),
  clips: z.array(row),
  extras: z.array(row),
  pains: z.array(
    text.extend({
      ...meta,
      frequency: line.optional(),
      workaround: line.optional(),
      loss: line.optional(),
      stage: line.optional(),
      note: line.optional(),
    }),
  ),
  books: z.array(
    z.object({
      ...meta,
      input: text,
      refs: z.array(row.extend({ why: line })).max(10),
      semantic: z.boolean(),
      tasks: z.array(z.object({ label: line, done: z.boolean() })),
      result: line,
      memo: line,
      amount: z.number(),
      price: z.number(),
      minutes: z.number(),
      rate: z.number(),
      cost: z.number(),
      custom: line.optional(),
      ai: opportunityPlan.optional(),
      projects: z
        .object({
          entries: z.array(row).max(12),
          queries: z.array(line),
          ok: z.array(line),
        })
        .optional(),
      localCandidates: z
        .array(row.extend({ why: line.optional() }))
        .max(6)
        .optional(),
      coverage: z
        .object({ total: z.number(), groups: z.number(), matched: z.number() })
        .optional(),
      searchResults: z.array(row).max(40).optional(),
      provider: line.optional(),
      aiWarnings: z.array(line).optional(),
      recovery: z
        .object({ code: line, status: z.number(), error: line })
        .optional(),
      research: z
        .object({
          field: line,
          task: line,
          terms: z.array(line),
          examined: z.number(),
          reviewed: z.number(),
          mode: line,
          queries: z.array(line),
          online: z.array(line),
          methodOnly: z.boolean().optional(),
        })
        .optional(),
    }),
  ),
})
function load() {
  try {
    const x = localStorage.getItem(ledger)
    return x ? valid.parse(JSON.parse(x)) : fresh
  } catch {
    return undefined
  }
}
const pages = (
  [
    ['home', '研究首页', Compass],
    ['radar', '机会雷达', RadarIcon],
    ['cases', '案例拆解', Layers],
    ['voices', '需求现场', MessagesSquare],
    ['sources', '全球信源', Globe2],
    ['cost', '报价试算', Calculator],
    ['pains', '痛点本', NotebookPen],
    ['plans', '研究报告', Files],
    ['saved', '我的收藏', Bookmark],
    ['feedback', '用户反馈', MessageSquareText],
    ['pricing', '会员方案', ChartNoAxesColumn],
  ] as const
).filter(([key]) => !guest || !['feedback', 'pricing'].includes(key))
const dock = [
  ['home', '首页', Compass],
  ['cases', '案例', Layers],
  ['radar', '雷达', RadarIcon],
  ['sources', '信源', Globe2],
  ['plans', '报告', Files],
] as const
const go = (path: string) => (location.hash = path)
const getPath = () => location.hash.slice(1) || 'home'
const webEmpty = {
  loading: false,
  ok: [] as string[],
  items: [] as Item[],
  queries: [] as string[],
}
function checkedBook(s: Study): Study {
  if (!s.research?.mode.includes('千问联网')) return s
  return { ...s, refs: gateRefs(s.refs, s.research, s.ai?.adaptation) }
}
const seed = load()
if (seed) seed.books = seed.books.map(checkedBook)
function App() {
  const [parallel, setParallel] = useState<{
    question: string
    items: Item[]
  }>()
  const [recoveryReason, recovering] = useState('')
  const menu = useRef<HTMLDetailsElement>(null)
  useEffect(() => {
    // When the on-screen keyboard covers the lower part of the composer,
    // keep the current field and its actions reachable at the native scale.
    const keepVisible = () => {
      const field = document.activeElement
      if (
        !(field instanceof HTMLElement) ||
        !field.matches('.askbox textarea,.askbox input') ||
        !matchMedia('(max-width: 900px)').matches
      )
        return
      const box = field.closest('.askbox')!
      const viewport = window.visualViewport
      const h = viewport?.height || window.innerHeight
      const y = viewport?.offsetTop || 0
      const rect = box.getBoundingClientRect()
      if (rect.bottom > h + y - 10 || rect.top < y + 56) {
        const target =
          rect.height < h - 80 ? rect : field.getBoundingClientRect()
        if (target.bottom > h + y - 10 || target.top < y + 56)
          window.scrollBy({ top: target.top - y - 64, behavior: 'instant' })
      }
    }
    const onFieldFocus = () => requestAnimationFrame(keepVisible)
    window.visualViewport?.addEventListener('resize', onFieldFocus)
    document.addEventListener('focusin', onFieldFocus)
    const dismiss = (e: Event) => {
      if (menu.current && !menu.current.contains(e.target as Node))
        menu.current.open = false
    }
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && menu.current) menu.current.open = false
    }
    window.addEventListener('pointerdown', dismiss)
    window.addEventListener('keydown', escape)
    return () => {
      window.visualViewport?.removeEventListener('resize', onFieldFocus)
      document.removeEventListener('focusin', onFieldFocus)
      window.removeEventListener('pointerdown', dismiss)
      window.removeEventListener('keydown', escape)
    }
  }, [])
  const [path, setPath] = useState(getPath),
    [db, update] = useState<Library>(seed || fresh),
    [rows, index] = useState<Item[]>([]),
    [failed, fail] = useState(false)
  const [drawer, show] = useState(
      !guest && new URLSearchParams(location.search).get('connect') === '1'
        ? 'connect'
        : '',
    ),
    [query, search] = useState(''),
    [picked, pick] = useState<Item[]>([]),
    [chosen, select] = useState<Item>(),
    [toast, notice] = useState('')
  const [input, change] = useState(empty),
    [busy, setBusy] = useState(false),
    [opts, options] = useState(false),
    [online, connect] = useState(!guest),
    [ready, status] = useState(false)
  const [ownerLive, setOwnerLive] = useState(true),
    [connected, linked] = useState(false),
    credentials = useRef(false),
    [problem, alertUser] = useState(''),
    [elapsed, tick] = useState(0)
  const access = useGuestAccess(busy)
  const live = guest ? access.live : ownerLive
  const enable = guest ? access.select : setOwnerLive
  useEffect(() => {
    if (!busy) return
    const id = window.setInterval(() => tick((v) => v + 1), 1000)
    return () => clearInterval(id)
  }, [busy])
  useEffect(() => {
    if (guest) return
    const syncAuth = () => {
      fetch('/api/ready')
        .then((r) => r.json())
        .then((v) => {
          credentials.current = !!v.connected
          linked(!!v.connected)
        })
        .catch(() => {})
    }
    window.addEventListener('focus', syncAuth)
    return () => window.removeEventListener('focus', syncAuth)
  }, [])
  const [web, net] = useState<Record<string, typeof webEmpty>>({}),
    [loaded, mark] = useState(!!seed)
  const [restore, preview] = useState<Library>()
  const timer = useRef<number>(0),
    box = useRef<HTMLTextAreaElement>(null),
    dbRef = useRef(db),
    running = useRef(false)
  const notify = (s: string) => {
    clearTimeout(timer.current)
    notice(s)
    timer.current = window.setTimeout(() => notice(''), 3300)
  }
  const save = (p: Partial<Library>) => {
    if (!loaded) throw Error('请先恢复资料备份')
    const next = { ...dbRef.current, ...p }
    localStorage.setItem(ledger, JSON.stringify(next))
    dbRef.current = next
    update(next)
  }
  const persist = (p: Partial<Library>) => {
    try {
      save(p)
      return true
    } catch {
      notify('保存失败。请检查浏览器储存空间或导出资料。')
      return false
    }
  }
  const all = useMemo(
    () => [
      ...db.clips,
      ...rows,
      ...db.extras.filter((v) => !rows.some((r) => r.id === v.id)),
    ],
    [db.clips, db.extras, rows],
  )

  const sources = useMemo(() => new Set(all.map((v) => v.group)).size, [all])
  const catalogById = useMemo(() => new Map(rows.map((v) => [v.id, v])), [rows])
  const [route, id] = path.split('/')
  const current = db.books.find((x) => x.id === id)
  const view = current
    ? 'plans'
    : pages.some((p) => p[0] === route)
      ? route
      : 'home'
  const top = pages.find((p) => p[0] === view)!
  useEffect(() => {
    const hash = () => {
      if (menu.current) menu.current.open = false
      setPath(getPath())
      scrollTo(0, 0)
      show('')
      select(undefined)
      notice('')
    }
    const key = (e: KeyboardEvent) => {
      if (
        (e.metaKey || e.ctrlKey) &&
        e.key.toLowerCase() === 'k' &&
        !document.querySelector('dialog[open]')
      ) {
        e.preventDefault()
        search('')
        show('search')
      }
    }
    const sync = (e: StorageEvent) => {
      if (e.key === ledger) {
        const latest = load()
        if (latest) {
          dbRef.current = latest
          update(latest)
        } else mark(false)
      }
    }
    addEventListener('hashchange', hash)
    addEventListener('keydown', key)
    addEventListener('storage', sync)
    loadCatalog()
      .then(index)
      .catch(() => fail(true))
    let n = 0
    function check() {
      fetch('/api/ready')
        .then((r) => r.json())
        .then((x) => {
          status(x.semantic)
          credentials.current = !!x.connected
          linked(!!x.connected)
          if (!x.semantic && n++ < 8) setTimeout(check, 1200)
        })
        .catch(() => status(false))
    }
    if (!guest) check()
    return () => {
      removeEventListener('hashchange', hash)
      removeEventListener('keydown', key)
      removeEventListener('storage', sync)
    }
  }, [])
  const a: Actions = {
    notify,
    open: (v) => select(v),
    study: (v) => {
      select(undefined)
      show('')
      edit({ ...empty, pain: v.name })
    },
    save: (v) => {
      const has = db.marked.includes(v.id)
      const extras = has
        ? db.extras.filter((x) => x.id !== v.id)
        : rows.some((r) => r.id === v.id) || db.clips.some((r) => r.id === v.id)
          ? db.extras
          : [...db.extras, v]
      if (
        persist({
          extras,
          marked: has
            ? db.marked.filter((x) => x !== v.id)
            : [v.id, ...db.marked],
        })
      )
        notify(has ? '已移出收藏' : '已放入我的收藏')
    },
    marked: db.marked,
    shelf: picked,
    pin: (v) => {
      if (picked.some((x) => x.id === v.id)) {
        pick(picked.filter((x) => x.id !== v.id))
        notify('已从手选参考移除')
        return
      }
      if (picked.length >= 5) {
        notify('最多手选 5 条，请给自动检索留些位置。')
        return
      }
      pick([...picked, v])
      notify('已加入参考，开始研究时会带上')
    },
  }
  const setBook = (s: Study, p: Partial<Study>) =>
    persist({
      books: dbRef.current.books.map((b) =>
        b.id === s.id ? { ...b, ...p } : b,
      ),
    })
  const edit = (x: Ask) => {
    change(x)
    options(!!x.res || !!x.who)
    go('home')
    setTimeout(() => {
      if (box.current) {
        scrollTo(0, 0)
        box.current.focus({ preventScroll: true })
      }
    }, 90)
  }
  const browse = async (s: Study) => {
    const t = intent(s.input)
    if (!t.external) {
      notify('未识别出可公开检索的主题，请补充具体场景。')
      return
    }
    net((o) => ({ ...o, [s.id]: { ...webEmpty, loading: true } }))
    try {
      const result = await post('web', { topic: t.external })
      net((o) => ({
        ...o,
        [s.id]: {
          ...result,
          loading: false,
          items: result.entries.filter((v: Item) => {
            const g = t.guard
            if (!g) return true
            const d = v.name + ' ' + v.desc
            return g.domain.test(d) && g.task.test(d) && !g.exclude?.test(d)
          }),
        },
      }))
      if (!result.queries.length && getPath() === 'report/' + s.id)
        notify('主题未匹配到公共检索词，保留本机结果。')
    } catch {
      net((o) => ({ ...o, [s.id]: webEmpty }))
      notify('在线目录未返回，已保留本机结果。')
    }
  }
  const clean = (x: Ask) =>
    !containsKey(JSON.stringify(x)) &&
    text.safeParse(x).success &&
    !!x.pain.trim()
  const run = async (x: Ask) => {
    alertUser('')
    if (!loaded) {
      notify('本机存储不可用。为避免丢失研究，先恢复资料。')
      return
    }
    if (!clean(x)) {
      notify('请写下一件具体的事，不要输入密钥。')
      box.current?.focus()
      return
    }
    if (!rows.length || running.current) return
    if (
      matchMedia('(max-width: 900px)').matches &&
      document.activeElement instanceof HTMLElement
    )
      document.activeElement.blur()
    if (!guest && live && !credentials.current) {
      show('launch')
      return
    }
    tick(0)
    recovering('')
    running.current = true
    setBusy(true)
    try {
      const full = compareLibrary(x, all)
      const coverage = {
        total: all.length,
        groups: sources,
        matched: full.length,
      }
      if (live) {
        const { refs: manual, signals: extra } = contextForStudy(
          x,
          picked,
          full,
          catalogById,
        )
        let candidates = uniqueRefs(full, manual)
        setParallel({ question: x.pain, items: candidates.slice(0, 3) })
        const independent = post('research', {
          input: { pain: x.pain, who: x.who },
          clips: [],
          online: false,
        }).catch(() => null)
        const local = independent
          .then((r) => r || { refs: [] })
          .then((result: { refs?: Ref[] }) => {
            candidates = uniqueRefs(
              [
                ...(result.refs || []).filter((r) => r.grade === 'direct'),
                ...candidates,
              ],
              manual,
            )
            if (candidates.length && running.current)
              setParallel({ question: x.pain, items: candidates })
          })
          .catch(() => {})
        let r
        try {
          r = await post('live', {
            requestId: crypto.randomUUID(),
            confirmed: true,
            pain: x.pain,
            who: x.who,
            resources: x.res,

            manual: extra,
          })
        } catch (error) {
          const reason = offlineReason(error)
          if (!reason) throw error
          recovering(reason)
          const draft = localDraft(
            x,
            manual,
            await independent,
            rows.filter(
              (v) => v.group === '产品与运营手册' || v.group === '实践指南',
            ),
            reason,
          )
          draft.coverage = coverage
          draft.localCandidates = uniqueRefs(full, draft.refs)
          if (!persist({ books: [draft, ...dbRef.current.books] })) {
            alertUser(
              guest
                ? '浏览器无法保存草案，请先导出已有资料。'
                : '本机草案无法保存，问题已保留。请先导出资料，避免重复付费。',
            )
            return
          }
          pick([])
          go('report/' + draft.id)
          return
        }
        const study = assemble(
          x,
          [...gateRefs(r.refs, r.research, r.plan?.adaptation), ...manual],
          false,
          r.research,
        )
        study.coverage = coverage
        if (r.research?.terms?.length) {
          const refined = compareLibrary(x, all, r.research.terms)
          candidates = uniqueRefs(
            [...candidates.slice(0, 2), ...refined, ...candidates],
            study.refs,
          )
        }
        study.aiWarnings = r.warnings || []
        const keepCandidates = () =>
          candidates.filter((c) => !study.refs.some((r) => r.url === c.url))
        study.localCandidates = keepCandidates()
        void local.then(() => {
          const saved = dbRef.current.books.find((b) => b.id === study.id)
          if (
            saved &&
            candidates.length &&
            JSON.stringify(saved.localCandidates) !==
              JSON.stringify(keepCandidates())
          )
            setBook(saved, { localCandidates: keepCandidates() })
        })
        if (r.plan) {
          study.ai = opportunityPlan.parse(r.plan)
          study.provider = '千问 Plus · 联网研究'
          study.tasks = study.ai.steps.map((label) => ({ label, done: false }))
        }
        if (!persist({ books: [study, ...dbRef.current.books] })) {
          saveFile(
            'BuildLens-未保存的研究.json',
            JSON.stringify({ ...fresh, books: [study] }, null, 2),
          )
          alertUser(
            '研究已生成，浏览器空间不足。已尝试下载备份，请勿重复发起。',
          )
          return
        }
        pick([])
        change(empty)
        options(false)
        go('report/' + study.id)
        return
      }
      const report = await post('research', {
        input: { pain: x.pain, who: x.who },
        clips: guest ? [] : db.clips.slice(0, 16),
        online,
      }).catch(() => null)
      const original: Ref[] = report?.refs || []
      const loose = uniqueRefs(
        [
          ...original.filter((r) => r.grade === 'direct'),
          ...full.slice(0, 3),
          ...original,
          ...full,
        ],
        picked,
        7,
      )
      const refs = [
        ...picked.map((v) => ({
          ...v,
          grade: 'manual' as const,
          why: '手动选择，请复核与当前问题的关系',
        })),
        ...loose.filter((v) => !picked.some((p) => p.url === v.url)),
      ].slice(0, 10)
      const s = assemble(x, refs, !!report?.semantic, report?.research)
      s.coverage = coverage
      s.localCandidates = uniqueRefs(full, s.refs)
      if (!persist({ books: [s, ...dbRef.current.books] })) return
      if (
        online &&
        s.research?.examined &&
        !refs.some((v) => v.grade === 'direct')
      ) {
        void post('projects', {
          input: { pain: x.pain, who: '' },
          online: true,
        })
          .then((projects) => {
            if (dbRef.current.books.some((b) => b.id === s.id))
              setBook(s, { projects })
          })
          .catch(() => {})
      }
      pick([])
      go('report/' + s.id)
      change(empty)
      options(false)
      if (!report) notify('本机研判未完成，已保留基础检索结果。')
    } catch (e) {
      const message = (e as Error)?.message
      if (live)
        alertUser(
          guest
            ? guestError(e)
            : message && /[一-龥]/.test(message)
              ? message
              : '连接中断，请先核对百炼用量。问题已保留，没有自动重试。',
        )
      else notify('本次没有生成草案，输入仍然保留。')
    } finally {
      setBusy(false)
      running.current = false
      recovering('')
    }
  }
  const archive = () => {
    const item = {
      ...input,
      id: crypto.randomUUID(),
      created: new Date().toISOString(),
    }
    if (!clean(item)) {
      notify('请先写下问题并移除密钥。')
      box.current?.focus()
      return
    }
    if (persist({ pains: [item, ...db.pains] }))
      notify('已记入痛点本，可继续完善')
  }
  const total = all.length
  const title = top[1]
  const shelf = (
    <div className="selected flex wrap">
      {picked.map((v) => (
        <button key={v.id} onClick={() => a.pin(v)}>
          {v.name.slice(0, 28)}
          <X />
        </button>
      ))}
    </div>
  )
  return (
    <>
      <div className="shell">
        <div className="stage">
          <header className="zenith">
            <div className="zen-inner">
              <a
                className="zen-logo"
                href="#home"
                aria-label="BuildLens 研究首页"
              >
                <img src="/mark.svg" alt="" />
                BuildLens
              </a>
              <nav aria-label="主导航">
                {pages.slice(0, 8).map(([key, name]) => (
                  <a
                    key={key}
                    href={'#' + key}
                    aria-current={view === key ? 'page' : undefined}
                  >
                    {name}
                  </a>
                ))}
              </nav>
              <div className="zen-utils">
                <button
                  className="quick"
                  aria-label="搜索项目与资料"
                  title="搜索项目与资料 ⌘ K"
                  onClick={() => {
                    search('')
                    show('search')
                  }}
                >
                  <Search />
                  <kbd>⌘ K</kbd>
                </button>
                {guest ? (
                  <button
                    type="button"
                    onClick={() => show('quota')}
                    aria-label="千问状态与好友额度"
                    title={access.reason}
                    className={
                      'signal guest-status ' +
                      (access.available ? 'linked' : '')
                    }
                  >
                    <i />
                    {access.available && access.quota
                      ? '千问余 ' +
                        Math.min(
                          access.quota.remaining,
                          access.quota.totalRemaining,
                        ) +
                        ' 次'
                      : '好友分享'}
                  </button>
                ) : (
                  <button
                    className={'signal ' + (connected ? 'linked' : '')}
                    disabled={busy}
                    onClick={() => show('connect')}
                  >
                    <i />
                    {connected ? '千问已连接' : '连接千问'}
                  </button>
                )}
                <details className="zen-more" ref={menu}>
                  <summary title="更多功能" aria-label="更多功能">
                    <MoreHorizontal className="desktop-more" />
                    <Menu className="phone-more" />
                  </summary>
                  <div
                    onClick={() => {
                      if (menu.current) menu.current.open = false
                    }}
                  >
                    {pages
                      .filter(([key]) => !dock.some(([id]) => id === key))
                      .map(([key, name, I]) => (
                        <a
                          key={key}
                          className={
                            pages.slice(0, 8).some(([k]) => k === key)
                              ? 'phone-extra'
                              : undefined
                          }
                          href={'#' + key}
                          aria-current={view === key ? 'page' : undefined}
                        >
                          <I />
                          {name}
                        </a>
                      ))}
                    <hr />
                    <button onClick={() => show('data')}>
                      <Database />
                      资料与备份
                    </button>
                    <button onClick={() => show('help')}>
                      <CircleHelp />
                      使用指南
                    </button>
                    <button
                      onClick={() => {
                        edit(empty)
                        pick([])
                        alertUser('')
                      }}
                      disabled={busy}
                    >
                      <Plus />
                      新建研究
                    </button>
                  </div>
                </details>
              </div>
            </div>
          </header>
          <main className={'canvas' + (view === 'home' ? ' landing' : '')}>
            {!loaded && (
              <p role="alert">
                浏览器资料读取失败，已暂停写入。可在资料与备份中恢复。
              </p>
            )}
            {failed ? (
              <div className="void">
                <h2>没有读到资料目录</h2>
                <button onClick={() => location.reload()}>重新加载</button>
              </div>
            ) : !rows.length ? (
              <div className="void">
                <Loader2 className="spin" />
                正在打开研究台…
              </div>
            ) : current ? (
              <Report
                key={current.id}
                a={a}
                s={current}
                total={total}
                edit={edit}
                web={web[current.id] || webEmpty}
                retryWeb={() => browse(current)}
                patch={(p) => setBook(current, p)}
              />
            ) : view === 'home' ? (
              <>
                <section className="hero">
                  <Lens />
                  <div className="hero-body">
                    <a href="#sources" className="orbit-label">
                      <span className="pulse" />
                      全球创业研究台
                      <span /> {pretty(total)} 条资料 · {sources} 个分组{' '}
                      <ArrowUpRight />
                    </a>
                    <h1>
                      说出痛点，
                      <br />
                      发现<span>创业机会</span>。
                    </h1>
                    {guest ? (
                      <>
                        <GuestAccess access={access} busy={busy} />
                        <button
                          className="phone-privacy"
                          onClick={() => show('quota')}
                        >
                          <ShieldCheck />
                          {live
                            ? '问题经站主电脑发至百炼，请勿填写隐私'
                            : access.available
                              ? '由站主电脑处理，不消耗联网次数'
                              : access.reason + ' · 可先检索资料'}
                          <ChevronRight />
                        </button>
                      </>
                    ) : (
                      <p>
                        {live
                          ? '从真实案例看谁有同样的难题、现有方案漏了什么、谁可能付费。'
                          : '在本机资料库查找类似的做法和需求，保留原文链接供你核对。'}
                      </p>
                    )}
                    <div className={'askbox' + (busy ? ' busy' : '')}>
                      <textarea
                        ref={box}
                        aria-label="描述你的问题"
                        maxLength={1200}
                        value={input.pain}
                        rows={2}
                        enterKeyHint="enter"
                        onKeyDown={(e) => {
                          if ((e.metaKey || e.ctrlKey) && e.key === 'Enter')
                            run(input)
                        }}
                        onChange={(e) =>
                          change({ ...input, pain: e.target.value })
                        }
                        placeholder="比如，我想用 AI 做副业，却不知道去哪找第一位付费客户…"
                        readOnly={busy}
                      />
                      {opts && (
                        <div className="condition">
                          <input
                            value={input.who}
                            placeholder="谁也遇到过？"
                            maxLength={300}
                            onChange={(e) =>
                              change({ ...input, who: e.target.value })
                            }
                          />
                          <input
                            value={input.res}
                            placeholder="手头资源、预算或时间"
                            maxLength={600}
                            onChange={(e) =>
                              change({ ...input, res: e.target.value })
                            }
                          />
                        </div>
                      )}
                      {picked.length > 0 && shelf}
                      <div className="ask-actions flex spread">
                        <div className="flex wrap">
                          <div className="choose">
                            <button
                              className="mode"
                              disabled={busy || (guest && !access.available)}
                              title={guest ? access.reason : undefined}
                              onClick={() => {
                                enable(true)
                                alertUser('')
                              }}
                              aria-pressed={live}
                            >
                              <Globe2 />
                              千问联网
                            </button>
                            <button
                              className="mode"
                              disabled={busy}
                              onClick={() => {
                                enable(false)
                                alertUser('')
                                connect(false)
                              }}
                              aria-pressed={!live}
                            >
                              <LibraryBig />
                              {guest ? '资料检索' : '本机资料'}
                            </button>
                          </div>
                          {!live && (
                            <button
                              className="subtle public-catalogue"
                              aria-pressed={online}
                              disabled={busy}
                              title="向公开目录发送通用检索词"
                              onClick={() => connect(!online)}
                            >
                              <Radio />
                              {online
                                ? '联网补充'
                                : guest
                                  ? '仅查资料库'
                                  : '仅本机'}
                            </button>
                          )}
                          <button
                            className="subtle ask-options"
                            disabled={busy}
                            aria-expanded={opts}
                            onClick={() => options(!opts)}
                            aria-pressed={opts}
                          >
                            <SlidersHorizontal />
                            补充条件
                          </button>
                          {input.pain.trim() && (
                            <button
                              className="icon"
                              title="存入痛点本"
                              aria-label="存入痛点本"
                              onClick={archive}
                            >
                              <NotebookPen />
                            </button>
                          )}
                        </div>
                        <div className="flex">
                          {!busy && (
                            <Voice
                              append={(value) =>
                                change({
                                  ...input,
                                  pain: (input.pain + value).slice(0, 1200),
                                })
                              }
                            />
                          )}
                          <button
                            className="launch"
                            title="⌘ + Enter"
                            disabled={busy}
                            onClick={() => run(input)}
                          >
                            {busy ? (
                              <>
                                <Loader2 className="spin" />
                                研究中 {elapsed}s
                              </>
                            ) : (
                              <>
                                开始研究 <ArrowRight />
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                    {problem ? (
                      <div className="issue" role="alert">
                        {problem}{' '}
                        {!guest && (
                          <button onClick={() => show('connect')}>
                            千问设置
                          </button>
                        )}{' '}
                        <button
                          onClick={() => {
                            enable(false)
                            connect(false)
                            alertUser('')
                          }}
                        >
                          {guest ? '改用资料检索' : '改用本机资料'}
                        </button>
                      </div>
                    ) : busy ? (
                      <div className="working" role="status">
                        {recoveryReason
                          ? recoveryReason + ' 正在整理已匹配的资料，无需重试。'
                          : live
                            ? '千问正在联网研究，同步比对已收录的资料。请保持页面打开。'
                            : '正在比对场景、操作和资料摘要…'}
                      </div>
                    ) : (
                      <div className="try flex wrap">
                        <span>试一试</span>
                        {['会议跟进', '网店上新', '第一位付费客户'].map(
                          (v, i) => (
                            <button
                              key={v}
                              onClick={() => {
                                edit({ ...empty, pain: examples[i] })
                                alertUser('')
                              }}
                            >
                              {v}
                              <ArrowUpRight />
                            </button>
                          ),
                        )}
                      </div>
                    )}
                    {!guest &&
                      live &&
                      connected &&
                      !problem &&
                      !recoveryReason && (
                        <small className="billing">
                          按百炼用量计费 · 中英文联网搜索，自动带入最多 2
                          条公开资料
                        </small>
                      )}
                  </div>
                </section>
                <div className="homebody">
                  {!busy && <Matches input={input} rows={all} a={a} />}
                  {busy && live && parallel?.question === input.pain && (
                    <LocalShelf items={parallel.items} a={a} />
                  )}
                  <Carousel a={a} rows={rows} />
                  <Radar rows={rows} a={a} edit={edit} compact />
                  {db.books.length > 0 && (
                    <section className="latest">
                      <div className="flex spread">
                        <h2>最近研究</h2>
                        <a className="quietlink" href="#plans">
                          全部报告 <ArrowRight />
                        </a>
                      </div>
                      {db.books.slice(0, 3).map((b) => (
                        <a
                          className="recent-row"
                          key={b.id}
                          href={'#report/' + b.id}
                        >
                          <Files />
                          <span>{b.input.pain}</span>
                          <small>
                            {b.refs.length} 条参考　{date(b.created)}
                          </small>
                          <ArrowUpRight />
                        </a>
                      ))}
                    </section>
                  )}
                  <Pathways />
                </div>
              </>
            ) : view === 'radar' ? (
              <Radar rows={rows} a={a} edit={edit} />
            ) : view === 'voices' ? (
              <Voices rows={rows} a={a} edit={edit} />
            ) : view === 'cost' ? (
              <PricingTool books={db.books} />
            ) : ['sources', 'cases', 'saved'].includes(view) ? (
              <Hub
                key={path}
                a={a}
                rows={all}
                query={id ? decode(id) : ''}
                mode={view}
                addClip={(v) => persist({ clips: [v, ...db.clips] })}
                removeClip={(id) =>
                  persist({
                    clips: db.clips.filter((x) => x.id !== id),
                    marked: db.marked.filter((k) => k !== id),
                  })
                }
              />
            ) : view === 'pains' ? (
              <Pains
                items={db.pains}
                setItems={(items) => save({ pains: items })}
                start={edit}
                notify={notify}
              />
            ) : view === 'feedback' || view === 'pricing' ? (
              <Value key={view} mode={view} notify={notify} />
            ) : (
              <>
                <div className="heading">
                  <div>
                    <div className="eyebrow">MY REPORTS</div>
                    <h1>{title}</h1>
                    <p>
                      回看你的问题、判断和参考资料，或导出一份可分享的报告。
                    </p>
                  </div>
                  <button className="primary" onClick={() => edit(empty)}>
                    <Plus />
                    新建研究
                  </button>
                </div>
                {!db.books.length ? (
                  <div className="void">
                    <Feather />
                    <h2>从你今天遇到的麻烦开始</h2>
                    <button className="secondary" onClick={() => edit(empty)}>
                      说出问题 <ArrowRight />
                    </button>
                  </div>
                ) : (
                  db.books.map((b) => (
                    <article className="paper dossier" key={b.id}>
                      <div className="flex spread">
                        <span className="eyebrow">
                          {date(b.created)}　·　
                          {b.ai
                            ? b.provider || '千问 Plus'
                            : guest
                              ? '资料草案'
                              : '本机草案'}
                          　·　
                          {b.refs.length} 条依据
                        </span>
                        <span className="tag">{b.ai ? '已分析' : '草案'}</span>
                      </div>
                      <h2>
                        <a href={'#report/' + b.id}>{b.input.pain}</a>
                      </h2>
                      <p>{studyReport(b).proposal.title}</p>
                      <div className="flex spread">
                        <button
                          className="subtle"
                          onClick={() => go('report/' + b.id)}
                        >
                          打开研究报告 <ArrowRight />
                        </button>
                        <button
                          className="icon"
                          aria-label="删除研究"
                          onClick={() => {
                            if (confirm('删除这份研究和对应的资料记录？'))
                              persist({
                                books: db.books.filter((x) => x.id !== b.id),
                              })
                          }}
                        >
                          <Trash2 />
                        </button>
                      </div>
                    </article>
                  ))
                )}
              </>
            )}
            {picked.length > 0 && view !== 'home' && !current && (
              <div className="tray flex spread">
                {shelf}
                <button className="primary" onClick={() => edit(input)}>
                  带入研究 <ArrowRight />
                </button>
              </div>
            )}
          </main>
          <nav className="phone-dock" aria-label="常用功能">
            {dock.map(([key, name, Icon]) => (
              <a
                key={key}
                href={'#' + key}
                aria-current={view === key ? 'page' : undefined}
                onClick={() => {
                  if (getPath() === key) scrollTo(0, 0)
                }}
              >
                <Icon />
                {name}
              </a>
            ))}
          </nav>
        </div>
      </div>
      {!guest && (drawer === 'connect' || drawer === 'launch') && (
        <Connect
          start={drawer === 'launch'}
          connected={connected}
          close={() => show('')}
          clear={async () => {
            try {
              await post('connection', { forget: true })
            } catch {
              notify('暂时无法清除，请停止本机服务。')
              return
            }
            credentials.current = false
            linked(false)
            show('')
            notify('已清除本机临时密钥')
          }}
          apply={async (auth) => {
            try {
              await post('connection', auth)
            } catch {
              notify('本机连接失败，请检查服务和密钥格式。')
              return
            }
            credentials.current = true
            linked(true)
            enable(true)
            show('')
            if (drawer === 'launch') void run(input)
            else notify('本机已配置，首次研究时验证权限')
          }}
        />
      )}
      {guest && drawer === 'quota' && (
        <Modal title="好友体验" close={() => show('')}>
          <div className="pad quota-panel">
            <GuestAccess access={access} busy={busy} />
            <p>
              联网研究由站主付费，每个浏览器最多 10 次，全站累计最多 100
              次。提交后会预留一次，即使研究未完成也可能占用次数。
            </p>
            <p>报告保存在当前浏览器，换设备或更换分享链接前请先导出。</p>
          </div>
        </Modal>
      )}
      {drawer === 'search' && (
        <Modal title="搜索项目与资料" close={() => show('')} wide>
          <div className="pad">
            <input
              autoFocus
              value={query}
              placeholder="输入项目名、关键词或领域，按回车看全部"
              onChange={(e) => search(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  go('sources/' + encodeURIComponent(query))
                  show('')
                }
              }}
            />
            {quickHits(all, query).map((v) => (
              <Row v={v} key={v.id} a={a} />
            ))}
          </div>
        </Modal>
      )}
      {drawer === 'help' && (
        <Modal title="怎样用 BuildLens" close={() => show('')}>
          <div className="pad">
            <h2>今天先解决一件小事</h2>
            {guest ? (
              <>
                <p>
                  在研究首页输入具体场景，按「开始研究」。资料检索由站主电脑处理，不消耗千问联网次数。开启「联网补充」时还会将主题词发送给公开目录。
                </p>
                <p>
                  千问联网由站主提供，使用站主的百炼余额。研究问题、补充条件、自选参考及匹配的公开简介会经站主电脑发送至阿里云百炼。请勿输入隐私、账号或机密信息。
                </p>
                <p>
                  报告保存在此浏览器。重新分析使用站主电脑上的千问模型。导出 PDF
                  时，报告内容也会发送至站主电脑生成文件。
                </p>
              </>
            ) : (
              <>
                {' '}
                <p>
                  从「研究首页」输入一段真实经历，点击「开始研究」或按 ⌘
                  Enter。「千问联网」将问题交给百炼中英文检索，并结合手选资料和最多两条匹配的公开简介做一次分析，按百炼使用量计费。搜索结果仅限可检索的公开网页，原文片段有重合并不能证明整条结论。
                  <br />
                  「本机资料」从已收录的项目中检索，不需要密钥。
                </p>
                <p>
                  「联网补充」会向 App Store、GitHub、Hacker News 和 Crossref
                  发送公开主题词。自动检索会从本机模型建议中筛选词表内的英文词组，可能透露问题所属领域。其余联网候选需手动核对。敏感场景请切换为仅本机。
                </p>
                <p>
                  每次联网会访问候选网页。若系统仅返回代理保留地址，会用阿里公共
                  DNS 解析公开主机名。请勿输入账号或个人隐私。密钥不会写入报告。
                </p>
              </>
            )}
            <h3>带走你的成果</h3>
            <p>
              报告提供 PDF、Word、Excel、Markdown、HTML、TXT、CSV 和
              JSON。文件包含来源直链，打开外部页面需要你的网络支持。
            </p>
          </div>
        </Modal>
      )}
      {drawer === 'data' && (
        <Modal
          title={guest ? '浏览器资料与备份' : '本机资料与备份'}
          close={() => show('')}
        >
          <div className="pad fields">
            <h2>
              {db.pains.length} 条痛点 · {db.books.length} 份研究
            </h2>
            <p>
              当前浏览器本地保存。备份包含研究、个人摘录、痛点和收藏。
              {!guest && '用户反馈可在其页面单独导出，密钥不进入备份。'}
            </p>
            <button
              className="secondary"
              onClick={() =>
                saveFile('BuildLens-研究备份.json', JSON.stringify(db, null, 2))
              }
            >
              <Download />
              导出研究备份
            </button>
            <label>
              从本版 JSON 备份合并
              <input
                type="file"
                accept=".json"
                onChange={async (e) => {
                  preview(undefined)
                  const f = e.target.files?.[0]
                  if (!f) return
                  try {
                    if (f.size > 5e6) throw Error()
                    const val = await f.text()
                    if (containsKey(val)) throw Error()
                    preview(valid.parse(JSON.parse(val)))
                  } catch {
                    notify('备份格式有误或超过 5 MB。')
                  }
                }}
              />
            </label>
            {restore && (
              <>
                <p>
                  备份中有 {restore.books.length} 份研究、{restore.pains.length}{' '}
                  条痛点及 {restore.clips.length} 条摘录。相同编号保留本机记录。
                </p>
                <button
                  className="primary"
                  onClick={() => {
                    const merge = <T extends { id: string }>(
                      a: T[],
                      b: T[],
                    ) => [
                      ...a,
                      ...b.filter((x) => !a.some((v) => v.id === x.id)),
                    ]
                    try {
                      const next = {
                        books: merge(db.books, restore.books.map(checkedBook)),
                        pains: merge(db.pains, restore.pains),
                        marked: [...new Set([...db.marked, ...restore.marked])],
                        clips: merge(db.clips, restore.clips),
                        extras: merge(db.extras, restore.extras),
                      }
                      localStorage.setItem(ledger, JSON.stringify(next))
                      update(next)
                      dbRef.current = next
                      mark(true)
                      preview(undefined)
                      notify('已合并')
                    } catch {
                      notify('合并失败，原资料已保留。')
                    }
                  }}
                >
                  确认合并
                </button>
              </>
            )}
          </div>
        </Modal>
      )}
      {chosen && <Detail v={chosen} a={a} close={() => select(undefined)} />}
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </>
  )
}
function quickHits(all: Item[], q: string) {
  const matches = q.trim()
    ? searchTerms(q)
    : (v: Item) => v.group === '深度拆解'
  const hits: Item[] = []
  for (const v of all) {
    if (matches(v)) hits.push(v)
    if (hits.length === 8) break
  }
  return hits
}
function decode(q: string) {
  try {
    return decodeURIComponent(q)
  } catch {
    return ''
  }
}
createRoot(document.querySelector('#root')!).render(<App />)
