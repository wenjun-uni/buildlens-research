import { useLayoutEffect, useRef, useState } from 'react'
import { Mic, Square, X } from 'lucide-react'
interface Engine {
  processLocally: boolean
  lang: string
  start: () => void
  stop: () => void
  abort: () => void
  onresult: (e: {
    results: { [i: number]: { [i: number]: { transcript: string } } }
  }) => void
  onerror: () => void
  onend: () => void
}
interface Recognizer {
  new (): Engine
  available: (opts: {
    langs: string[]
    processLocally: true
  }) => Promise<string>
  install?: (opts: { langs: string[] }) => Promise<boolean>
}

function recognizer() {
  const win = window as unknown as {
    SpeechRecognition?: Recognizer
    webkitSpeechRecognition?: Recognizer
  }
  return win.SpeechRecognition || win.webkitSpeechRecognition
}

const fallback =
  '点输入框，用 Mac「编辑 → 开始听写」或手机键盘的话筒输入，也可以直接打字。'

export function Voice({ append }: { append: (text: string) => void }) {
  const instance = useRef<Engine | null>(null)
  const current = useRef(append)
  const mounted = useRef(false)
  const [status, set] = useState('')
  const [installable, offer] = useState(false)
  const [active, activate] = useState(false)
  const [busy, wait] = useState(false)
  useLayoutEffect(() => {
    current.current = append
  }, [append])
  useLayoutEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      const mic = instance.current
      instance.current = null
      mic?.abort()
    }
  }, [])

  async function install() {
    const Speech = recognizer()
    if (busy || active || !installable || !Speech?.install) return
    wait(true)
    offer(false)
    set('浏览器正在联网安装中文听写包，可以先打字。')
    try {
      const ok = await Speech.install({ langs: ['zh-CN'] })
      if (mounted.current)
        set(
          ok
            ? '安装完成。请再次点击麦克风开始听写。'
            : '安装未完成。' + fallback,
        )
    } catch {
      if (mounted.current) set('安装未完成。' + fallback)
    } finally {
      if (mounted.current) wait(false)
    }
  }

  async function listen() {
    if (busy) return
    if (instance.current) {
      instance.current.stop()
      return
    }
    const Speech = recognizer()
    offer(false)
    wait(true)
    set('正在检查本机听写支持…')
    try {
      if (!Speech?.available || !('processLocally' in Speech.prototype))
        throw Error()
      const state = await Speech.available({
        langs: ['zh-CN'],
        processLocally: true,
      })
      if (!mounted.current) return
      if (state === 'downloadable' && Speech.install) {
        offer(true)
        set('中文离线听写包需要联网下载。安装后再点麦克风，也可以直接打字。')
        return
      }
      if (state === 'downloading') {
        set('中文听写包正在下载，完成后请再点麦克风。' + fallback)
        return
      }
      if (state !== 'available') throw Error()
      const mic = new Speech()
      mic.lang = 'zh-CN'
      mic.processLocally = true
      mic.onresult = (e) => {
        if (instance.current !== mic) return
        const text = e.results[0]?.[0]?.transcript.trim()
        if (text) current.current(text)
      }
      mic.onend = () => {
        if (instance.current !== mic) return
        activate(false)
        instance.current = null
      }
      mic.onerror = () => {
        if (instance.current !== mic) return
        mic.onend()
        set('听写未完成。请检查麦克风权限，或直接输入。')
      }
      instance.current = mic
      activate(true)
      set('')
      mic.start()
    } catch {
      if (!mounted.current) return
      instance.current = null
      activate(false)
      set('此浏览器没有可用的中文离线听写。' + fallback)
    } finally {
      if (mounted.current) wait(false)
    }
  }
  return (
    <>
      <button
        className="rd-mic"
        type="button"
        aria-label={active ? '停止听写' : '语音输入'}
        aria-pressed={active}
        disabled={busy}
        title={active ? '停止听写' : '使用设备离线听写'}
        onClick={listen}
      >
        {active ? <Square size={17} fill="currentColor" /> : <Mic size={18} />}
      </button>
      {(active || status) && (
        <div className="rd-voice-msg">
          <span role="status">
            {active ? '正在本机听写，点方块结束。' : status}
          </span>
          {installable && (
            <button type="button" onClick={install}>
              安装中文听写包
            </button>
          )}
          {!active && !busy && (
            <button
              className="rd-close"
              type="button"
              aria-label="关闭听写提示"
              onClick={() => {
                offer(false)
                set('')
              }}
            >
              <X size={16} />
            </button>
          )}
        </div>
      )}
    </>
  )
}
