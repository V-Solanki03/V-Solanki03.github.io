import { useRef } from 'react'
import { audio } from '@/audio/engine'
import { nav } from '@/config/site'
import { reducedMotion } from '@/lib/device'
import { clamp, damp } from '@/lib/math'
import { scrollTo, useTicker } from '@/lib/motion'
import { useApp } from '@/lib/store'
import { shots } from '@/scene/director'
import { stage } from '@/scene/stage'

/**
 * Navigation as a small bar chart: a hump of bars stands where you are, and
 * another follows the pointer. Click a name, or drag along the bars.
 */
const PER = 7
const COUNT = nav.length * PER
const first = nav.map((n) => shots.findIndex((s) => s.section === n.id))

/** Where you are, in sections: 2 is the middle of the third, 2.5 is on the way to the fourth. */
function here(t: number) {
  let i = first.length - 1
  while (i > 0 && t < first[i] - 0.5) i--
  const stations = (first[i + 1] ?? shots.length) - first[i]
  return i - 0.5 + (t - first[i] + 0.5) / stations
}

export function ScaleNav() {
  const section = useApp((s) => s.section)
  const root = useRef<HTMLElement>(null)
  const bars = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLOListElement>(null)
  const heights = useRef(new Float32Array(COUNT).fill(0.12))
  const hover = useRef({ x: 0, on: 0, want: 0 })
  const drag = useRef({ on: false, x: 0, y: 0, moved: false })

  useTicker((_, dt) => {
    if (!bars.current || !list.current) return
    const pos = here(stage.t)
    const h = hover.current
    h.on = damp(h.on, h.want, 12, dt)
    const all = heights.current
    for (let i = 0; i < COUNT; i++) {
      // Section i is centred on i, and its bars spread half a step either way.
      const u = (i + 0.5) / PER - 0.5
      const at = Math.exp(-(((u - pos) * 1.5) ** 2))
      const under = Math.exp(-(((u - h.x) * 1.9) ** 2)) * h.on * 0.8
      const want = 0.12 + 0.88 * Math.max(at, under)
      const next = reducedMotion ? want : damp(all[i], want, 14, dt)
      if (Math.abs(next - all[i]) < 0.0015) continue
      all[i] = next
      const el = bars.current.children[i] as HTMLElement
      el.style.transform = `scaleY(${next.toFixed(3)})`
      el.style.opacity = (0.3 + next * 0.7).toFixed(2)
    }
    const tall = bars.current.clientHeight
    for (let i = 0; i < nav.length; i++) {
      const label = list.current.children[i].firstElementChild!.firstElementChild as HTMLElement
      const y = `translateY(${(-all[i * PER + (PER >> 1)] * tall).toFixed(1)}px)`
      if (label.style.transform !== y) label.style.transform = y
    }
  }, [])

  return (
    <nav
      ref={root} className="scale" aria-label="Sections"
      onPointerDown={(e) => {
        drag.current = { on: true, x: e.clientX, y: window.scrollY, moved: false }
      }}
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect()
        hover.current.x = ((e.clientX - r.left) / r.width) * nav.length - 0.5
        hover.current.want = e.pointerType === 'mouse' ? 1 : 0
        const d = drag.current
        if (!d.on) return
        const dx = e.clientX - d.x
        if (!d.moved && Math.abs(dx) < 8) return
        if (!d.moved) e.currentTarget.setPointerCapture(e.pointerId)
        d.moved = true
        const max = document.documentElement.scrollHeight - window.innerHeight
        scrollTo(clamp(d.y + (dx / r.width) * max, 0, max), { immediate: true })
      }}
      onPointerLeave={() => (hover.current.want = 0)}
      onPointerUp={() => (drag.current.on = false)}
      onPointerCancel={() => (drag.current.on = false)}
    >
      <div ref={bars} className="scale-bars" aria-hidden="true">
        {Array.from({ length: COUNT }, (_, i) => <i key={i} />)}
      </div>
      <ol ref={list}>
        {nav.map((n) => (
          <li key={n.id}>
            <a
              href={`#${n.id}`} data-cursor="link" draggable={false} aria-current={section === n.id ? 'true' : undefined}
              onPointerEnter={(e) => { if (e.pointerType === 'mouse') audio.hover() }}
              onClick={(e) => {
                e.preventDefault()
                if (drag.current.moved) return
                audio.click()
                scrollTo(n.id === 'home' ? 0 : n.id)
              }}
            >
              <span>{n.label}</span>
            </a>
          </li>
        ))}
      </ol>
    </nav>
  )
}
