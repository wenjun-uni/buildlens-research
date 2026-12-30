import { exportBackup } from './backup'
import { saveFile } from './utils'
import { ServiceInfo, SignIn } from './ServiceInfo'
import { type Caps } from './Online'
import { Research } from './Research'
import { History } from './History'
import { fromLead, fromVersion, type Input } from './researchModel'
import React, { useEffect, useLayoutEffect, useState, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowLeft,
  Columns2,
  BookOpenCheck,
  FlaskConical,
  X,
} from 'lucide-react'
import './style.css'
import { useLibrary } from './store'
import { Home, initialFilters } from './Home'
import { Detail } from './Detail'
import { Library } from './Library'
import { caseOf } from './model'
import { Workspace, pages, preview } from './Workspace'
import { Compare } from './Compare'
import { Lab } from './Lab'
import { Evidence } from './Evidence'
import './studio.css'
import { Ideas } from './Ideas'
import { Pricing } from './Pricing'
history.scrollRestoration = 'manual'
function App() {
  const {
    db,
    update,
    loaded,
    pending,
    syncState,
    lastSaved,
    errorStatus,
    retry,
    reload,
    clear,
    resume,
  } = useLibrary()
  const [panel, setPanel] = useState(false)
  const signedOut = syncState === 'expired'
  const syncLabel = {
    loading: '读取中',
    saving: '同步中',
    saved: '已同步',
    error: '同步失败',
    expired: '未登录',
    conflict: '待处理',
  }[syncState]
  const [route, setRoute] = useState({
    path: location.pathname,
    edit: history.state?.edit,
  })
  const path = route.path,
    slug = path.split('/')[2],
    id = path.startsWith('/case/') ? 'seed/' + slug + '/1' : slug
  const c = caseOf(db, id)
  const [filters, setFilters] = useState(initialFilters),
    [lead, setLead] = useState(''),
    [session, start] = useState<{ input: Input; n: number }>({
      input: fromLead(''),
      n: 0,
    })
  const [caps, setCaps] = useState<Caps>({
    research: false,
    transcription: false,
    researchModel: '',
    transcribeModel: '',
    maxSeconds: 600,
  })
  const online = caps.research
  const [toast, setToast] = useState(''),
    timer = useRef<number>(0),
    info = useRef<HTMLDialogElement>(null)
  function notify(s: string) {
    clearTimeout(timer.current)
    setToast(s)
    timer.current = window.setTimeout(() => setToast(''), 3300)
  }
  const scroll = useRef<{ y: number; focus?: string }>({ y: 0 })
  function go(p: string, edit?: string) {
    history.replaceState(
      { ...history.state, y: scrollY, focus: document.activeElement?.id },
      '',
    )
    history.pushState({ inside: true, edit }, '', p)
    scroll.current = { y: 0 }
    setRoute({ path: p, edit })
    document.querySelectorAll('audio').forEach((el) => el.pause())
  }
  function back() {
    if (history.state?.inside) history.back()
    else go('/')
  }
  const unsaved = useRef(false)
  function allowNew() {
    return (
      !unsaved.current ||
      confirm('研究台还有未保存的编辑。放弃这些编辑，开始新研究？')
    )
  }
  function begin(text: string, audio?: File, material = false) {
    if (!allowNew()) return false
    unsaved.current = false
    setLead('')
    start({
      input: material
        ? { ...fromLead('', audio), text }
        : fromLead(text, audio),
      n: session.n + 1,
    })
    go('/research')
    return true
  }
  function supplement() {
    if (!allowNew()) return
    unsaved.current = false
    start({ input: fromVersion(db, id), n: session.n + 1 })
    go('/research')
  }
  useEffect(() => {
    const pop = () => {
      scroll.current = history.state || { y: 0 }
      setRoute({ path: location.pathname, edit: history.state?.edit })
    }
    addEventListener('popstate', pop)
    return () => {
      removeEventListener('popstate', pop)
    }
  }, [])
  useEffect(() => {
    if (signedOut) {
      info.current?.close()
      setPanel(false)
      document.querySelectorAll('audio').forEach((a) => a.pause())
    } else if (loaded) void refresh()
  }, [signedOut, loaded])
  async function refresh() {
    try {
      const response = await fetch('/api/capabilities', {
        cache: 'no-store',
        signal: AbortSignal.timeout(6000),
      })
      if (!response.ok) throw Error()
      setCaps(await response.json())
      return true
    } catch {
      setCaps((old) => ({
        ...old,
        research: false,
        transcription: false,
        issue: '服务暂不可用，请检查网络。',
      }))
      return false
    }
  }
  async function logout() {
    if (pending) {
      info.current?.close()
      notify('请先处理未同步的修改。')
      return true
    }
    if (!confirm('退出这台设备？尚未保存的页面输入会丢失。')) return true
    try {
      const r = await fetch('/api/logout', {
        method: 'POST',
        signal: AbortSignal.timeout(10000),
      })
      if (!r.ok) return false
      clear()
      try {
        sessionStorage.removeItem('bl-research')
      } catch {}
      location.replace('/')
      return true
    } catch {
      return false
    }
  }
  function takeCopy() {
    try {
      saveFile('BuildLens-待同步资料.json', exportBackup(db))
    } catch {
      notify('暂时无法导出，请检查资料内容和大小。')
    }
  }
  function settings() {
    setPanel(true)
    info.current?.showModal()
    void refresh()
  }
  useLayoutEffect(() => {
    if (!loaded) return
    const { y, focus } = scroll.current
    window.scrollTo(0, y || 0)
    const el =
      (focus && document.getElementById(focus)) ||
      document.querySelector<HTMLElement>('main:not([hidden] *),[role=main]')
    if (el) {
      if (!focus) el.setAttribute('tabindex', '-1')
      el.focus({ preventScroll: true })
    }
    document.title =
      'BuildLens · ' +
      (pages.find((page) => page.path === path)?.name || c?.name || '研究报告')
  }, [route, loaded])
  const [choices, setIds] = useState<string[]>([])
  const ids = choices.filter((id) => !!caseOf(db, id))
  function add(id: string) {
    if (ids.includes(id)) {
      setIds(ids.filter((v) => v !== id))
      return
    }
    if (ids.length >= 3) {
      notify('最多对比 3 个项目，请先移除一个')
      return
    }
    setIds([...ids, id])
  }
  if (signedOut)
    return preview ? (
      <a href="/preview">重新进入本机预览</a>
    ) : (
      <SignIn enter={resume} expired={pending} />
    )
  return (
    <Workspace
      {...{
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
      }}
    >
      <dialog
        className="info"
        ref={info}
        onClose={() => setPanel(false)}
        aria-label={preview ? '本机预览' : '私人云空间'}
      >
        {panel && preview && (
          <div className="st-about">
            <div className="row between">
              <h2>本机预览</h2>
              <button
                className="st-icon"
                aria-label="关闭设置"
                onClick={() => info.current?.close()}
              >
                <X size={19} />
              </button>
            </div>
            <p>
              你可以核对来源、对比项目、保存实验和导出资料。记录只保存在这台 Mac
              的独立预览空间。
            </p>
            <p>
              在灵感雷达输入或说出问题，点「千问交叉分析」。核对参考，填入百炼北京
              API Key，确认后调用一次千问
              Plus。密钥不会保存。自动转写和研究台的付费调用仍关闭。
            </p>
            <button
              onClick={() => {
                info.current?.close()
                go('/library')
              }}
            >
              查看我的资料
            </button>
          </div>
        )}
        {panel && !preview && (
          <ServiceInfo
            caps={caps}
            lastSaved={lastSaved}
            close={() => info.current?.close()}
            refresh={refresh}
            logout={logout}
          />
        )}
      </dialog>
      {(syncState === 'conflict' || syncState === 'error') && (
        <div className="warn sync-problem" role="alert">
          <b>
            {syncState === 'conflict'
              ? '另一台设备已经保存了新版本。'
              : errorStatus === 413
                ? '资料超过 24 MB，请精简内容。'
                : errorStatus === 422
                  ? '资料含不支持的内容或疑似密钥，请检查后重试。'
                  : '暂时无法同步，请检查网络。'}
          </b>
          {pending && (
            <p>改动还没有保存。请保留当前页面，或导出副本后再合并。</p>
          )}
          <div className="row">
            {pending && <button onClick={takeCopy}>导出待同步副本</button>}
            {syncState !== 'conflict' && (
              <button onClick={retry}>重新同步</button>
            )}
            {pending && (
              <button
                onClick={() => {
                  if (confirm('放弃本页尚未同步的改动，读取最新云端资料？'))
                    reload()
                }}
              >
                读取云端版本
              </button>
            )}
          </div>
        </div>
      )}
      {loaded && (
        <div hidden={path !== '/research'}>
          <Research
            settings={settings}
            caps={caps}
            active={path === '/research'}
            key={session.n}
            initial={session.input}
            unsaved={unsaved}
            {...{ db, update, go, notify }}
          />
        </div>
      )}
      {loaded && (
        <Ideas
          {...{ db, update, go, notify, path, online, settings, lead }}
          jump={route.edit}
        />
      )}
      {!loaded ? (
        <p role="status">正在读取资料…</p>
      ) : ['/ideas', '/sources', '/pains', '/plan'].includes(
          path,
        ) ? null : path === '/pricing' ? (
        <Pricing go={go} />
      ) : path === '/' ? (
        <Home
          {...{ db, update, go, begin, ids, setIds, add }}
          f={filters}
          setF={setFilters}
        />
      ) : path === '/compare' ? (
        <Compare {...{ db, update, go, notify, ids, setIds }} />
      ) : path === '/lab' ? (
        <Lab
          key={route.edit}
          initialId={route.edit}
          {...{ db, update, go, notify }}
        />
      ) : path === '/evidence' ? (
        <Evidence
          key={route.edit}
          initialId={route.edit}
          {...{ db, update, go, notify }}
        />
      ) : path === '/library' ? (
        <Library
          key={String(route.edit || '')}
          {...{ db, update, go, notify }}
        />
      ) : path === '/research' ? null : (
        <>
          <div className="back row">
            <button className="plain" onClick={back}>
              <ArrowLeft size={17} />
              返回
            </button>
            {c && (
              <div className="row st-jump">
                <button
                  onClick={() => {
                    if (ids.includes(id) || ids.length < 3) {
                      if (!ids.includes(id)) add(id)
                      go('/compare')
                    } else notify('对比栏已满，请先移除一个项目')
                  }}
                >
                  <Columns2 size={15} />
                  对比
                </button>
                <button onClick={() => go('/evidence', id)}>
                  <BookOpenCheck size={15} />
                  查证据
                </button>
                <button onClick={() => go('/lab', id)}>
                  <FlaskConical size={15} />
                  做实验
                </button>
              </div>
            )}
          </div>
          {db.versions.some((v) => v.id === id) && (
            <History key={id} {...{ db, id, go, supplement }} />
          )}
          {c ? (
            <Detail
              key={id + (route.edit || '')}
              {...{ c, db, update, notify }}
              versionId={id}
              editId={route.edit}
              onResearch={supplement}
            />
          ) : db.versions.some((v) => v.id === id) ? null : (
            <main className="narrow">没有找到这份资料，请返回选择。</main>
          )}
        </>
      )}
      <div className={'toast' + (toast ? ' visible' : '')} role="status">
        {toast}
      </div>
    </Workspace>
  )
}
function Gate() {
  const [mode, set] = useState('loading')
  async function check() {
    try {
      const response = await fetch('/api/session', {
        cache: 'no-store',
        signal: AbortSignal.timeout(8000),
      })
      if (!response.ok) throw Error()
      const logged = (await response.json()).signedIn
      if (!logged && preview) {
        location.replace('/preview')
        return
      }
      set(logged ? 'app' : 'login')
    } catch {
      set('error')
    }
  }
  useEffect(() => {
    void check()
  }, [])
  if (mode === 'app') return <App />
  if (mode === 'login') return <SignIn enter={() => set('app')} />
  return (
    <div className="signin">
      {mode === 'error' ? (
        <button onClick={check}>暂时无法连接，点此重试</button>
      ) : (
        '正在打开 BuildLens…'
      )}
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<Gate />)
