import { Composer } from './Composer'
import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react'
import {
  RadioTower,
  NotebookPen,
  Orbit,
  Globe2,
  Gem,
  Columns2,
  FlaskConical,
  Compass,
  FolderOpen,
  ScanSearch,
  BookOpenCheck,
  Search,
  ArrowRight,
  CornerDownLeft,
  PanelLeft,
  Menu,
  X,
  Plus,
  Settings2,
  AudioLines,
  ArrowUpRight,
  Bookmark,
  ChevronRight,
  CloudCheck,
  Monitor,
  Command,
  FileText,
} from 'lucide-react'
import type { DB } from './types'
import { pathOf, seeds, seedId, caseOf } from './model'
export const preview =
  location.host === '127.0.0.1:4320' && location.protocol === 'http:'
export const pages = [
  { path: '/ideas', icon: RadioTower, name: '灵感雷达' },
  { path: '/sources', icon: Globe2, name: '全球信源' },
  { path: '/pains', icon: NotebookPen, name: '痛点本' },
  { path: '/plan', icon: Orbit, name: '方案工坊' },
  { path: '/', icon: Compass, name: '案例拆解', label: '发现' },
  { path: '/research', icon: ScanSearch, name: '研究台', label: '研究' },
  { path: '/compare', icon: Columns2, name: '项目对比' },
  { path: '/evidence', icon: BookOpenCheck, name: '证据库' },
  { path: '/lab', icon: FlaskConical, name: '实验室' },
  { path: '/library', icon: FolderOpen, name: '我的资料' },
  { path: '/pricing', icon: Gem, name: '会员方案' },
]
type Shell = {
  loaded: boolean
  db: DB
  path: string
  go: (path: string, edit?: string) => void
  settings: () => void
  syncLabel: string
  online: boolean
  begin: (s: string, file?: File, material?: boolean) => boolean
  lead: string
  setLead: (s: string) => void
  children: ReactNode
}
export function Workspace({
  loaded,
  db,
  path,
  go,
  settings,
  syncLabel,
  online,
  begin,
  lead,
  setLead,
  children,
}: Shell) {
  const [compact, collapse] = useState(false),
    [show, setShow] = useState(false),
    [index, select] = useState(0),
    [all, more] = useState(false)
  const modal = useRef<HTMLDialogElement>(null),
    [proposal, compose] = useState('')
  const audio = useRef<HTMLInputElement>(null),
    field = useRef<HTMLInputElement>(null),
    box = useRef<HTMLDivElement>(null),
    drawer = useRef<HTMLDialogElement>(null)
  const current = path.startsWith('/case/')
    ? '/'
    : path.startsWith('/report/')
      ? '/library'
      : path
  const title = path.startsWith('/case/')
    ? '项目拆解'
    : path.startsWith('/report/')
      ? '研究报告'
      : pages.find((p) => p.path === current)?.name
  const marks = db.bookmarks
    .map((b) => ({ id: b.targetId, c: caseOf(db, b.targetId) }))
    .filter((b) => b.c)
    .reverse()
  const term = lead.toLowerCase().trim()
  function focus() {
    field.current?.focus()
    setShow(true)
    select(0)
  }
  function dismiss() {
    setShow(false)
    field.current?.blur()
    drawer.current?.close()
  }
  function open(p: string, edit?: string) {
    dismiss()
    go(p, edit)
  }
  const matches = seeds
    .map((c) => ({ id: seedId(c), c }))
    .concat(
      db.versions.flatMap((v) => (v.case ? [{ id: v.id, c: v.case }] : [])),
    )
    .filter(({ c }) =>
      [c.name, c.slug, c.by, c.question, c.category, c.sections.stack.text]
        .join(' ')
        .toLowerCase()
        .includes(term),
    )
  const items = [
    ...matches.slice(0, term ? 6 : 3).map(({ c, id }) => ({
      key: id,
      title: c.name,
      hint: c.category,
      run: () => open(pathOf(id)),
      icon: FileText,
      src: id.startsWith('seed/') ? '/art/' + c.slug + '.svg' : '',
    })),
    ...pages
      .filter((p) => p.name.includes(term) && p.path !== current)
      .map((p) => ({
        key: p.path,
        title: p.name,
        hint: '前往',
        run: () => open(p.path),
        icon: p.icon,
        src: '',
      })),
  ]
  const start = () => {
    dismiss()
    begin(lead)
  }
  const enter = {
    key: 'new',
    title: '开始研究',
    hint: term ? '带入这条线索' : '项目、链接或转写',
    run: start,
    icon: Plus,
    src: '',
  }
  if (term)
    items.splice(matches.length ? 1 : 0, 0, {
      key: 'radar',
      title: '检索全球信源',
      hint: '项目、工具和课程',
      run: () => open('/sources', 'filter'),
      icon: Globe2,
      src: '',
    })
  if (!term || (!matches.length && /^https?:/.test(term))) items.unshift(enter)
  else if (!matches.length) items.splice(1, 0, enter)
  else items.splice(Math.min(matches.length, term ? 6 : 3), 0, enter)
  useEffect(() => {
    function key(e: globalThis.KeyboardEvent) {
      if (
        e.key.toLowerCase() === 'k' &&
        (e.ctrlKey || e.metaKey) &&
        !document.querySelector('dialog[open]')
      ) {
        e.preventDefault()
        focus()
        field.current?.select()
      }
    }
    function out(e: Event) {
      if (!box.current?.contains(e.target as Node)) setShow(false)
    }
    addEventListener('keydown', key)
    document.addEventListener('pointerdown', out)
    return () => {
      removeEventListener('keydown', key)
      document.removeEventListener('pointerdown', out)
    }
  }, [])
  useEffect(() => {
    setShow(false)
    drawer.current?.close()
  }, [path])
  function keys(e: KeyboardEvent<HTMLInputElement>) {
    if (e.nativeEvent.isComposing) return
    if (e.key === 'Escape') {
      e.preventDefault()
      dismiss()
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      const next =
        (index + items.length + (e.key === 'ArrowDown' ? 1 : -1)) % items.length
      select(next)
      setShow(true)
      document
        .getElementById('cmd-' + next)
        ?.scrollIntoView({ block: 'nearest' })
    }
    if (e.key === 'Enter') {
      e.preventDefault()
      if (e.ctrlKey || e.metaKey) start()
      else items[index]?.run()
    }
  }
  const brand = (
    <a
      className="bl-logo"
      href="/ideas"
      onClick={(e) => {
        e.preventDefault()
        open('/ideas')
      }}
    >
      <img src="/mark.svg" alt="" width="35" height="35" />
      <span>BuildLens</span>
    </a>
  )
  const menu = (mobile = false) => (
    <div className="st-menu">
      <div className="st-word">
        {brand}
        {mobile && (
          <button className="st-icon" aria-label="收起菜单" onClick={dismiss}>
            <X size={20} />
          </button>
        )}
      </div>
      <button
        className="st-create"
        aria-label="发起研究"
        title="发起研究"
        onClick={() => {
          dismiss()
          if (!proposal && lead) compose(lead)
          modal.current?.showModal()
          modal.current?.querySelector('textarea')?.focus()
        }}
      >
        <Plus size={19} strokeWidth={2.25} />
        <span>发起研究</span>
      </button>
      <div className="st-group">发现与验证</div>
      <nav aria-label="主导航">
        {pages.map(({ path: p, name, label, icon: Icon }) => (
          <a
            key={p}
            href={p}
            title={name}
            aria-label={label || name}
            aria-current={current === p ? 'page' : undefined}
            onClick={(e) => {
              if (!e.metaKey && !e.ctrlKey) {
                e.preventDefault()
                open(p)
              }
            }}
          >
            <Icon size={19} />
            <span>{name}</span>
            {p === '/pains' && !!db.pains?.length && (
              <sup>{db.pains.length}</sup>
            )}
            {p === '/plan' && !!db.books?.length && (
              <sup>{db.books.length}</sup>
            )}
            {p === '/lab' && !!db.attempts.length && (
              <sup>{db.attempts.length}</sup>
            )}
          </a>
        ))}
      </nav>
      <div className="st-saves">
        <button className="st-group" onClick={() => open('/library')}>
          我的收藏
          <ChevronRight size={14} />
        </button>
        {marks.slice(0, all ? 15 : 3).map(({ id, c }) => (
          <button className="st-fave" key={id} onClick={() => open(pathOf(id))}>
            {id.startsWith('seed/') ? (
              <img src={'/art/' + c!.slug + '.svg'} alt="" />
            ) : (
              <Bookmark size={15} />
            )}
            <span>{c!.name}</span>
          </button>
        ))}
        {marks.length > 3 && (
          <button className="st-more" onClick={() => more(!all)}>
            {all ? '收起列表' : '查看更多'}
          </button>
        )}
        {!marks.length && (
          <p>
            点项目上的 <Bookmark size={13} /> 收藏，下次从这里继续看。
          </p>
        )}
      </div>
      <div className="st-flex" />
      <button
        className="st-audio"
        aria-label="导入录音"
        title="选择本机录音"
        onClick={() => {
          dismiss()
          audio.current?.click()
        }}
      >
        <AudioLines size={19} />
        <span>导入录音</span>
        <ArrowUpRight size={15} />
      </button>
      <button
        className="st-op"
        aria-label="空间设置"
        title="空间设置"
        onClick={() => {
          dismiss()
          settings()
        }}
      >
        <Settings2 size={18} />
        <span>空间设置</span>
      </button>
    </div>
  )
  return (
    <div className={'studio' + (compact ? ' st-compact' : '')}>
      <Composer
        modal={modal}
        value={proposal}
        edit={compose}
        begin={begin}
        go={go}
      />
      <aside className="st-side">{menu()}</aside>
      <dialog
        ref={drawer}
        className="st-drawer"
        aria-label="菜单"
        onClick={(e) => {
          if (e.target === drawer.current) dismiss()
        }}
      >
        {menu(true)}
      </dialog>
      <input
        type="file"
        hidden
        ref={audio}
        accept="audio/*,.m4a"
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) begin(lead, file)
          e.target.value = ''
        }}
      />
      <div className="st-body">
        <header className="st-toolbar">
          <div className="st-head">
            <button
              className="st-icon st-panel"
              aria-label={compact ? '展开侧栏' : '折叠侧栏'}
              onClick={() => collapse(!compact)}
            >
              <PanelLeft size={18} />
            </button>
            <button
              className="st-icon st-menu-open"
              aria-label="打开菜单"
              onClick={() => drawer.current?.showModal()}
            >
              <Menu size={21} />
            </button>
            <strong>{title}</strong>
            <div
              className="st-search"
              ref={box}
              onBlur={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node))
                  setShow(false)
              }}
            >
              <Search size={17} />
              <input
                disabled={!loaded}
                ref={field}
                aria-label="研究线索"
                autoComplete="off"
                aria-haspopup="dialog"
                role="combobox"
                aria-expanded={show}
                aria-controls="st-results"
                aria-activedescendant={show ? 'cmd-' + index : undefined}
                value={lead}
                placeholder="搜索项目、粘贴链接或输入问题"
                onChange={(e) => {
                  setLead(e.target.value)
                  select(0)
                  setShow(true)
                }}
                onFocus={() => {
                  setShow(true)
                  select(0)
                }}
                onKeyDown={keys}
              />
              {show ? (
                <button aria-label="关闭搜索" onClick={dismiss}>
                  <X size={16} />
                </button>
              ) : (
                <kbd>
                  <Command size={12} />K
                </kbd>
              )}
              {show && (
                <div
                  id="st-results"
                  role="dialog"
                  aria-label="快捷操作"
                  className="st-results"
                >
                  {items.map(
                    ({ key, title, hint, run, icon: Icon, src }, i) => (
                      <button
                        type="button"
                        aria-label={title}
                        id={'cmd-' + i}
                        aria-current={index === i}
                        key={key}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={run}
                        onMouseMove={() => select(i)}
                      >
                        {src ? <img src={src} alt="" /> : <Icon size={18} />}
                        <span>{title}</span>
                        <small>{hint}</small>
                        {index === i ? (
                          <CornerDownLeft size={14} />
                        ) : (
                          <ArrowRight size={14} />
                        )}
                      </button>
                    ),
                  )}
                  <button
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      dismiss()
                      audio.current?.click()
                    }}
                  >
                    <AudioLines size={18} />
                    <span>选择本机录音</span>
                    <small>先试听再选段</small>
                  </button>
                </div>
              )}
            </div>
            <button
              className="local"
              aria-label={
                preview ? '本机预览设置' : online ? '千问设置' : '连接千问'
              }
              onClick={settings}
              title={
                preview ? '本机预览设置' : online ? '千问设置' : '连接千问'
              }
            >
              {preview ? <Monitor size={17} /> : <CloudCheck size={17} />}
              <span className="local-label">
                {preview && syncLabel === '已同步' ? '本机预览' : syncLabel}
              </span>
              {!preview && <span>{online ? '千问设置' : '连接千问'}</span>}
            </button>
          </div>
        </header>
        <div className="st-content">{children}</div>
      </div>
    </div>
  )
}
