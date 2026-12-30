import { useEffect, useRef } from 'react'
import { ArrowUpRight, Pause, Play } from 'lucide-react'
import { useState } from 'react'
const tau = Math.PI * 2
function scene(c: CanvasRenderingContext2D) {
  let seed = 345642
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  function glow(x: number, y: number, r: number, color: string, yScale = 1) {
    c.save()
    c.translate(x, y)
    c.scale(1, yScale)
    const g = c.createRadialGradient(0, 0, 0, 0, 0, r)
    g.addColorStop(0, color)
    g.addColorStop(0.4, color.slice(0, 7) + '25')
    g.addColorStop(1, color.slice(0, 7) + '00')
    c.fillStyle = g
    c.fillRect(-r, -r, 2 * r, 2 * r)
    c.restore()
  }
  function spark(x: number, y: number, s: number) {
    glow(x, y, 10 * s, '#63daffba')
    c.fillStyle = '#e5fcff'
    c.beginPath()
    c.arc(x, y, s, 0, tau)
    c.fill()
    glow(x, y, 11 * s, '#dfffffde', 0.062)
  }
  c.globalCompositeOperation = 'lighter'
  glow(-77, -62, 358, '#12638c9a')
  glow(110, 16, 341, '#204ec293')
  for (let i = 0; i < 3100; i++) {
    const x = 1040 * random() - 520,
      y = random() * 794 - 397,
      r = random() ** 6
    c.fillStyle = 'rgba(173,216,255,' + (0.04 + random() ** 3 * 0.54) + ')'
    c.beginPath()
    c.arc(x, y, 0.26 + 0.66 * r, 0, tau)
    c.fill()
  }
  for (let i = 0; i < 34; i++)
    spark(random() * 870 - 435, random() * 610 - 305, 0.4 + random() * 0.83)
  c.rotate(-0.392)
  for (let j = 0; j < 2; j++) {
    c.save()
    c.rotate(j * 0.12 - 0.02)
    c.beginPath()
    c.ellipse(0, 0, 368 - j * 84, 142 + j * 39, 0, 0, tau)
    c.lineWidth = 0.63
    c.setLineDash(j ? [1, 6] : [28, 3, 1, 4, 2, 3])
    c.strokeStyle = j ? '#8de9ff66' : '#70dcfc39'
    c.stroke()
    c.restore()
  }
  glow(0, -4, 435, '#477dfa9e', 0.25)
  glow(-130, -26, 311, '#27fbd8a7', 0.22)
  const disk = c.createLinearGradient(-435, 0, 458, 0)
  for (const [x, col] of [
    [0, '#15318500'],
    [0.11, '#1bacf3'],
    [0.29, '#34ffcd'],
    [0.42, '#bbfff6'],
    [0.56, '#82d9ff'],
    [0.67, '#468bff'],
    [0.78, '#a478ff'],
    [1, '#4331b800'],
  ] as const)
    disk.addColorStop(x, col)
  // Light paths around the far and near sides of the lens.
  function ribbon(side: number) {
    for (let i = 0; i < 1190; i++) {
      const core = i % 3 === 0
      const f = core ? random() ** 3 * 0.19 : random() ** 1.8
      const radius = 124 + f * 146
      const extent = 390 + random() * 160
      const boost = core ? 0.056 : 0.014
      const phase = random() * tau
      const thickness = (random() - 0.5) * (core ? 3 : 23)
      const step = 0.014
      const path = new Path2D()
      let from = -1 + random() * 0.5,
        to = 1 - random() * 0.4
      if (i % 4 === 0) {
        from = random() * 1.8 - 1
        to = from + 0.02 + random() * 0.31
      }
      for (let t = from; t <= to; t += step) {
        const x = t * extent
        const arc = Math.sqrt(Math.max(0, 1 - t * t))
        const u = x / radius
        const bend = 1 / Math.pow(1 + u ** 6, 0.48)
        const y =
          side < 0
            ? -arc * (19 + 32 * f) - radius * 0.84 * bend
            : arc * (26 + 44 * f) + radius * 0.11 * bend
        const dy =
          thickness +
          Math.sin(t * 13 + phase) * (0.8 + f * 4) +
          Math.sin(t * 28 + phase) * 0.55
        path.lineTo(x, y + dy)
      }
      c.globalAlpha = boost * (0.14 + random()) * (1 - 0.77 * f)
      c.strokeStyle = disk
      c.lineWidth = random() ** 3 * 2 + 0.32
      c.stroke(path)
    }
    c.globalAlpha = 1
  }
  ribbon(-1)
  glow(-119, -38, 117, '#23ffe996')
  glow(140, -40, 146, '#6962ffc0')
  c.globalCompositeOperation = 'source-over'
  const rim = c.createRadialGradient(0, 0, 0, 0, 0, 166)
  ;[
    [0, '#030610'],
    [0.53, '#020614'],
    [0.665, '#061126'],
    [0.707, '#164477'],
    [0.733, '#89dfff'],
    [0.747, '#78eaffb0'],
    [0.81, '#209cdc6a'],
    [1, '#1288cc00'],
  ].forEach(([p, v]) => rim.addColorStop(+p, v.toString()))
  c.fillStyle = rim
  c.fillRect(-166, -166, 332, 332)
  c.globalCompositeOperation = 'lighter'
  for (let i = 0; i < 86; i++) {
    c.strokeStyle = disk
    c.globalAlpha = 0.01 + random() ** 3 * 0.15
    c.lineWidth = 0.2 + random() ** 2 * 1.1
    const start = random() * tau
    c.beginPath()
    c.arc(0, 0, 121 + random() ** 2 * 25, start, start + random() * 2)
    c.stroke()
  }
  c.globalAlpha = 1
  glow(-103, -77, 122, '#38fedd80')
  glow(40, 102, 139, '#6348ed70')
  ribbon(1)
  for (let i = 0; i < 9600; i++) {
    const x = (random() - 0.5) * 850
    const y =
      (random() - 0.5) * 143 * (1 - Math.abs(x / 488)) +
      (x * x < 150 * 150 ? 52 : 21)
    c.globalAlpha = random() ** 3 * 0.87
    c.fillStyle = disk
    c.fillRect(x, y, random() * 1.6 + 0.2, 0.35 + random() * 0.98)
  }
  c.globalAlpha = 1
  glow(-193, 13, 157, '#14e5ffaf', 0.1)
  glow(130, 31, 215, '#876df1aa', 0.18)
  spark(-191, 20, 2.4)
  spark(152, 24, 2.1)
  spark(58, -116, 1.6)
  spark(-228, -107, 1.4)
}
export function Lens() {
  const art = useRef<HTMLCanvasElement>(null)
  const [stop, pause] = useState(
    () => matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const halted = useRef(stop)
  useEffect(() => {
    halted.current = stop
  }, [stop])
  useEffect(() => {
    const el = art.current!,
      ctx = el.getContext('2d')
    if (!ctx) return
    const small = window.matchMedia('(max-width: 900px)')
    if (small.matches) {
      el.width = 950
      el.height = 790
    }
    const w = el.width,
      h = el.height,
      ratio = w / 950
    ctx.translate(w / 2, h / 2)
    ctx.scale(ratio, ratio)
    scene(ctx)
    el.classList.add('lit')
    const target = el.parentElement!,
      hero = target.parentElement!
    let raf = 0,
      tx = 0,
      ty = 0,
      py = 0,
      px = 0,
      s = 0,
      active = true
    const move = (event: PointerEvent) => {
      tx = event.clientX / window.innerWidth - 0.5
      ty = event.clientY / window.innerHeight - 0.5
    }
    const paint = () => {
      raf = 0
      if (!active) return
      if (small.matches) {
        el.style.transform = ''
        return
      }
      const dest = halted.current ? 0 : Math.min(1, scrollY / 600)
      px += ((halted.current ? 0 : tx) - px) * 0.079
      py += ((halted.current ? 0 : ty) - py) * 0.079
      s += (dest - s) * 0.09
      el.style.transform =
        'translate3d(' +
        px * 27 +
        'px,' +
        (py * 25 + s * 104) +
        'px,0) rotate(' +
        (px * 4 + s * 17) +
        'deg) scale(' +
        (1 + s * 0.27) +
        ')'
      target.style.setProperty('--dy', s * 62 + 'px')
      if (
        Math.abs(s - dest) > 0.0008 ||
        Math.abs(px - (halted.current ? 0 : tx)) > 0.001 ||
        Math.abs(py - (halted.current ? 0 : ty)) > 0.001
      )
        queue()
    }
    const queue = () => {
      if (!raf && active) raf = requestAnimationFrame(paint)
    }
    const track = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return
      move(e)
      queue()
    }
    const io = new IntersectionObserver(([e]) => {
      active = e.isIntersecting
      queue()
    })
    io.observe(hero)
    window.addEventListener('pointermove', track)
    window.addEventListener('scroll', queue, { passive: true })
    return () => {
      cancelAnimationFrame(raf)
      io.disconnect()
      window.removeEventListener('pointermove', track)
      window.removeEventListener('scroll', queue)
    }
  }, [])
  return (
    <div className={'lens-field' + (stop ? ' still' : '')}>
      <canvas width={1710} height={1422} aria-hidden="true" ref={art} />
      <div className="glints" aria-hidden="true">
        <i />
        <i />
        <i />
      </div>
      {[
        ['yc', 'YC 创业公司', 'Y', 'Y Combinator'],
        ['cn', '国内独立开发者', '独', '国内独立开发者'],
        ['hn', 'Show HN', 'H', 'Show HN'],
      ].map(([k, q, icon, name]) => (
        <a
          key={k}
          className={'relay relay-' + k}
          href={'#sources/' + encodeURIComponent(q)}
        >
          <b>{icon}</b>
          {name}
          <ArrowUpRight />
        </a>
      ))}
      <button
        type="button"
        onClick={() => pause(!stop)}
        aria-label={stop ? '播放动效' : '暂停动效'}
        className="lens-switch"
      >
        {stop ? <Play /> : <Pause />}
      </button>
    </div>
  )
}
