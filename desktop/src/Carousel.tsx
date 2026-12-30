import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import {
  ArrowUpRight,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Shuffle,
} from 'lucide-react'
import type { Item } from './match'
import type { Actions } from './UI'
import {
  casePool,
  deckHash,
  groupInfo,
  moveDeck,
  restoreDeck,
  roundOrder,
  type DeckPosition,
  type Move,
} from './caseShuffle'
import './carousel.css'

type Vec = [number, number, number]
const { sin, cos, PI } = Math
const cross = ([x, y, z]: Vec, [a, b, c]: Vec): Vec => [
  y * c - z * b,
  z * a - x * c,
  x * b - y * a,
]
function unit([x, y, z]: Vec): Vec {
  const l = Math.hypot(x, y, z) || 1
  return [x / l, y / l, z / l]
}
const hues = [163, 259, 209, 325]

/** A case ID gives each miniature its own folded surface, lighting and perspective. */
function renderStudy(canvas: HTMLCanvasElement, id: string, slot: number) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const h = deckHash(id)
  const tilt = 0.29 + ((h >>> 4) % 7) / 24,
    angle = ((h % 37) * PI) / 40
  const variant = (h >>> 10) % 4
  const profile = 3 + ((h >>> 15) % 4)
  const tube = 0.2 + ((h >>> 8) % 6) / 59
  const rotate = ([x, y, z]: Vec): Vec => {
    const v = y * cos(tilt) - z * sin(tilt)
    return [
      x * cos(angle) - v * sin(angle),
      x * sin(angle) + v * cos(angle),
      y * sin(tilt) + z * cos(tilt),
    ]
  }
  function track(t: number): Vec {
    const r = 1 + 0.17 * cos(profile * t)
    switch (variant) {
      case 0:
        return [
          0.46 * (sin(t) + 2 * sin(2 * t)),
          0.46 * (cos(t) - 2 * cos(2 * t)),
          -0.46 * sin(3 * t),
        ]
      case 1:
        return [r * cos(t), r * sin(t), 0.53 * sin(profile * t)]
      case 2:
        return [cos(t) * 1.16, sin(2 * t) * 0.87, 0.58 * sin(t)]
      default:
        return [1.1 * cos(t), 1.1 * sin(t), 0.29 * sin(3 * t)]
    }
  }
  const steps = variant === 0 ? 150 : 113,
    sides = 32
  const verts: Vec[][] = []
  let extent = 0
  for (let i = 0; i <= steps; i++) {
    const t = (i * PI * 2) / steps
    const [x, y, z] = track(t),
      [a, b, c] = track(t + 0.001)
    const tangent = unit([a - x, b - y, c - z])
    const n = unit(cross(tangent, [0, 0, 1]))
    const m = cross(tangent, n)
    const vertices: Vec[] = []
    const twist = variant === 3 ? t * 1.5 : t
    for (let j = 0; j < sides; j++) {
      const f = (j * PI * 2) / sides
      const rx = (variant === 3 ? 0.57 : tube * 1.21) * cos(f)
      const ry = (variant === 3 ? 0.16 : tube) * sin(f)
      const u = rx * cos(twist) - ry * sin(twist),
        v = rx * sin(twist) + ry * cos(twist)
      const p = rotate([
        x + n[0] * u + m[0] * v,
        y + n[1] * u + m[1] * v,
        z + n[2] * u + m[2] * v,
      ])
      extent = Math.max(extent, Math.abs(p[0]), Math.abs(p[1]))
      vertices.push(p)
    }
    verts.push(vertices)
  }
  const faces: { z: number; quad: Vec[]; shade: string }[] = []
  for (let i = 0; i < steps; i++)
    for (let j = 0; j < sides; j++) {
      const k = (j + 1) % sides
      const a = verts[i][j],
        b = verts[i + 1][j],
        c = verts[i + 1][k],
        d = verts[i][k]
      const normal = unit(
        cross(
          [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
          [d[0] - a[0], d[1] - a[1], d[2] - a[2]],
        ),
      )
      if (normal[2] <= 0) continue
      const [nx, ny, nz] = normal
      const z = (a[2] + b[2] + c[2] + d[2]) * 0.25
      const rim = (1 - nz) ** 3
      const spec = Math.max(0, -0.33 * nx - 0.43 * ny + 0.84 * nz) ** 11
      const shine = 0.35 * nx - 0.73 * ny + 0.24 * nz
      const l =
        43 + shine * 23 + spec * 32 + rim * 34 + z * 12 + (i % 5 === 0 ? 7 : 0)
      const tone =
        hues[slot] +
        (h % 13) -
        6 +
        Math.round(16 * nx + 19 * ny + (1 - nz) * 14)
      faces.push({
        z,
        quad: [a, b, c, d],
        shade:
          'hsl(' +
          tone +
          ' 83% ' +
          Math.round(Math.min(97, Math.max(13, l))) +
          '%)',
      })
    }
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  const scale = (canvas.width * 0.464) / extent,
    mid = canvas.width / 2
  ctx.lineJoin = 'round'
  ctx.lineWidth = 1.35
  for (const { quad, shade } of faces.sort((a, b) => a.z - b.z)) {
    ctx.fillStyle = ctx.strokeStyle = shade
    ctx.beginPath()
    for (const [x, y] of quad) ctx.lineTo(mid + x * scale, mid + y * scale)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
  }
}
const StudyArt = memo(function StudyArt({
  id,
  slot,
}: {
  id: string
  slot: number
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    if (ref.current) renderStudy(ref.current, id, slot)
  }, [id, slot])
  return <canvas aria-hidden="true" ref={ref} width={300} height={300} />
})

function load(key: string) {
  try {
    return restoreDeck(localStorage.getItem(key))
  } catch {
    return undefined
  }
}

const fmt = (n: number) => n.toLocaleString('en-US')
function CaseDeck({
  items,
  storageKey,
  a,
}: {
  items: Item[]
  storageKey: string
  a: Actions
}) {
  const rail = useRef<HTMLDivElement>(null)
  const [position, setPosition] = useState<DeckPosition>(
    () =>
      load(storageKey) ?? {
        seed: crypto.getRandomValues(new Uint32Array(1))[0],
        at: 0,
        last: 0,
      },
  )
  const current = useRef(position)
  const [volatile, setVolatile] = useState(false)
  const direction = useRef(1)
  const drag = useRef<{
    id: number
    x: number
    y: number
    distance: number
  } | null>(null)
  const suppress = useRef(false)
  const sync = useCallback((next: DeckPosition) => {
    if (next.at !== current.current.at)
      direction.current = next.at < current.current.at ? -1 : 1
    current.current = next
    setPosition(next)
  }, [])
  const commit = useCallback(
    (next: DeckPosition) => {
      sync(next)
      try {
        localStorage.setItem(storageKey, JSON.stringify(next))
        setVolatile(false)
      } catch {
        setVolatile(true)
      }
    },
    [storageKey, sync],
  )
  useEffect(() => {
    const existing = load(storageKey)
    if (existing) sync(existing)
    else commit(current.current)
    function update(event: StorageEvent) {
      if (event.key === storageKey) {
        const next = restoreDeck(event.newValue)
        if (next) sync(next)
      }
    }
    window.addEventListener('storage', update)
    return () => window.removeEventListener('storage', update)
  }, [storageKey, sync, commit])
  const move = useCallback(
    (m: Move) => {
      const stored = load(storageKey)
      const base =
        stored && stored.last > current.current.last ? stored : current.current
      const next = moveDeck(base, m)
      if (next.at !== current.current.at) commit(next)
    },
    [storageKey, commit],
  )
  useEffect(() => {
    const el = rail.current
    if (!el) return
    let delta = 0,
      previous = 0,
      cooldown = 0
    function wheel(e: WheelEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      // The compact layout has a native horizontal scroll surface per group.
      if (window.matchMedia('(max-width: 900px)').matches) return
      const horizontal = Math.abs(e.deltaX) > Math.abs(e.deltaY)
      const units = e.deltaMode === 1 ? 22 : e.deltaMode === 2 ? 150 : 1
      const amount = (horizontal ? e.deltaX : e.deltaY) * units
      // Leave ordinary two-finger vertical scrolling to the page.
      if (!horizontal && !e.shiftKey && Math.abs(amount) < 40) return
      if (amount < 0 && current.current.at === 0) return
      const t = performance.now()
      if (e.cancelable) e.preventDefault()
      if (t < cooldown) return
      if (t - previous > 190 || amount * delta < 0) delta = 0
      previous = t
      delta += amount
      if (Math.abs(delta) < 34) return
      move(delta > 0 ? 'ahead' : 'back')
      delta = 0
      cooldown = t + 390
    }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => el.removeEventListener('wheel', wheel)
  }, [move])
  const shown = groupInfo(items.length, position.at)
  const progress = groupInfo(items.length, position.last)
  const order = useMemo(
    () => roundOrder(items.length, position.seed, shown.round),
    [items.length, position.seed, shown.round],
  )
  const group = Array.from(
    order.subarray(shown.start, shown.end),
    (n) => items[n],
  )
  const reviewing = position.at < position.last
  const reset = () => {
    drag.current = null
    rail.current?.removeAttribute('data-dragging')
    rail.current?.style.removeProperty('--bl-drag')
  }
  return (
    <section
      className="bl-deck"
      aria-label="精选案例"
      aria-roledescription="轮播"
      onKeyDown={(e) => {
        if (e.altKey || e.ctrlKey || e.metaKey) return
        if (!['ArrowLeft', 'ArrowRight', 'End'].includes(e.key)) return
        e.preventDefault()
        rail.current?.focus({ preventScroll: true })
        move(
          e.key === 'ArrowLeft'
            ? 'back'
            : e.key === 'ArrowRight'
              ? 'ahead'
              : 'latest',
        )
      }}
    >
      <div className="bl-deck-head">
        <h2>精选案例</h2>
        <a href="#cases">
          全部案例 <ArrowUpRight />
        </a>
        <div className="bl-deck-controls">
          <button
            className="bl-deck-prev"
            disabled={!position.at}
            aria-label="上一组"
            title="上一组（←）"
            onClick={() => move('back')}
          >
            <ChevronLeft />
          </button>
          <button
            className="bl-deck-forward"
            aria-label="下一组"
            title="下一组（→）"
            onClick={() => move('ahead')}
          >
            <ChevronRight />
          </button>
          <button
            className="bl-deck-next"
            title="从尚未展示的案例中随机抽取"
            onClick={() => move('fresh')}
          >
            <Shuffle />
            {progress.end === items.length ? '开启新一轮' : '换一组'}
          </button>
        </div>
      </div>
      <div
        ref={rail}
        className="bl-deck-rail"
        tabIndex={0}
        aria-label="案例卡片，可左右滑动浏览，使用方向键切换组"
        aria-keyshortcuts="ArrowLeft ArrowRight End"
        onClickCapture={(e) => {
          if (suppress.current && e.detail) {
            e.preventDefault()
            e.stopPropagation()
            suppress.current = false
          }
        }}
        onPointerDown={(e) => {
          if (e.button !== 0 || !e.isPrimary) return
          suppress.current = false
          if (window.matchMedia('(max-width: 900px)').matches) return
          if ((e.target as Element).closest('.bl-deck-save')) return
          drag.current = {
            id: e.pointerId,
            x: e.clientX,
            y: e.clientY,
            distance: 0,
          }
        }}
        onPointerMove={(e) => {
          const p = drag.current
          if (!p || p.id !== e.pointerId) return
          if (!e.buttons && e.pointerType === 'mouse') {
            reset()
            return
          }
          const dx = e.clientX - p.x
          if (!suppress.current) {
            if (Math.abs(dx) < 7) return
            if (Math.abs(e.clientY - p.y) > Math.abs(dx)) {
              reset()
              return
            }
            e.currentTarget.setPointerCapture(e.pointerId)
            e.currentTarget.dataset.dragging = 'true'
            suppress.current = true
          }
          p.distance = dx
          e.currentTarget.style.setProperty(
            '--bl-drag',
            Math.max(-92, Math.min(92, dx * 0.65)) + 'px',
          )
        }}
        onPointerUp={(e) => {
          const p = drag.current
          if (!p || p.id !== e.pointerId) return
          if (Math.abs(p.distance) > 40) move(p.distance < 0 ? 'ahead' : 'back')
          reset()
        }}
        onLostPointerCapture={reset}
        onPointerCancel={reset}
      >
        <div
          key={position.at}
          className="bl-deck-group"
          data-reverse={direction.current < 0}
          data-count={group.length}
        >
          {group.map((v, i) => {
            const saved = a.marked.includes(v.id)
            return (
              <article key={v.id} className="bl-deck-card" data-id={v.id}>
                <button
                  className="bl-deck-open"
                  aria-label={'查看拆解 ' + v.name}
                  onClick={() => a.open(v)}
                >
                  <StudyArt id={v.id} slot={i} />
                  <span className="bl-deck-label">{v.category || v.group}</span>
                  <strong title={v.name}>{v.name}</strong>
                  <span className="bl-deck-copy">
                    {v.desc || v.lesson || v.tags || v.url}
                  </span>
                  <span className="bl-deck-meta">
                    <span>{v.source || v.group}</span>
                    <span>
                      查看拆解 <ArrowUpRight />
                    </span>
                  </span>
                </button>
                <button
                  className="bl-deck-save"
                  aria-label={(saved ? '取消收藏' : '收藏') + v.name}
                  aria-pressed={saved}
                  onClick={() => a.save(v)}
                >
                  <Bookmark fill={saved ? 'currentColor' : 'none'} />
                </button>
              </article>
            )
          })}
        </div>
      </div>
      <div className="bl-deck-info">
        <div className="bl-deck-progress" aria-live="polite" aria-atomic="true">
          {reviewing ? (
            <>
              <span>
                回看第 {fmt(shown.round + 1)} 轮 · 第 {fmt(shown.index + 1)} 组
              </span>
              <button onClick={() => move('latest')}>回到最新</button>
            </>
          ) : (
            <>
              <span>第 {fmt(progress.round + 1)} 轮</span>
              <span>
                已展示 <b>{fmt(progress.end)}</b> / {fmt(items.length)}
              </span>
              <span>本轮不重复</span>
            </>
          )}
        </div>
        <span className={volatile ? 'bl-deck-warning' : 'bl-deck-hint'}>
          {volatile
            ? '浏览器存储不可用，刷新后进度会重置'
            : '滚轮或左右拖动切换'}
        </span>
      </div>
    </section>
  )
}
export function Carousel({ rows, a }: { rows: Item[]; a: Actions }) {
  const pool = useMemo(() => casePool(rows), [rows])
  return pool.items.length ? (
    <CaseDeck key={pool.key} storageKey={pool.key} items={pool.items} a={a} />
  ) : null
}
