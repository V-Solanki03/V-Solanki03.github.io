import { useEffect, useRef } from 'react'
import { finePointer, reducedMotion } from '@/lib/device'
import { damp } from '@/lib/math'
import { gsap } from '@/lib/motion'

/**
 * The cursor is a loose key from the field.
 *   nothing under it   a small key, following
 *   link or button     opens into a frame and is drawn to the element
 *   a shape            grows and says what a click does
 *   text field         steps aside
 * Links opt in with data-cursor, and data-magnet makes an element lean in.
 */
type Mode = { size: number; round: number; fill: number; label: string }
const modes: Record<string, Mode> = {
  idle: { size: 15, round: 4, fill: 1, label: '' },
  link: { size: 38, round: 11, fill: 0, label: '' },
  press: { size: 74, round: 18, fill: 1, label: 'Press' },
  open: { size: 74, round: 18, fill: 1, label: 'Open' },
  drag: { size: 66, round: 16, fill: 1, label: 'Turn' },
  pick: { size: 44, round: 12, fill: 0, label: '' },
  find: { size: 30, round: 9, fill: 0, label: '' },
  text: { size: 0.01, round: 2, fill: 0, label: '' },
}

export function Cursor() {
  const on = finePointer && !reducedMotion
  const box = useRef<HTMLDivElement>(null)
  const key = useRef<HTMLDivElement>(null)
  const label = useRef<HTMLSpanElement>(null)
  const dot = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!on) return
    const s = { x: innerWidth / 2, y: innerHeight / 2, tx: innerWidth / 2, ty: innerHeight / 2, size: 0, round: 4, fill: 1, press: 0, seen: 0 }
    let mode = modes.idle
    let magnet: HTMLElement | null = null
    let down = false

    const release = () => {
      magnet?.style.removeProperty('--px')
      magnet?.style.removeProperty('--py')
      magnet = null
    }
    /** Works out what is under the pointer and picks a mode for it. */
    const read = (t: Element | null) => {
      box.current?.toggleAttribute('data-sheet', !!t?.closest?.('.sheet'))
      box.current?.toggleAttribute('data-panel', !!t?.closest?.('.query, .keepsake'))
      const field = t?.closest?.('input:not([type=range]), textarea')
      const hit = t?.closest?.<HTMLElement>('[data-cursor], a, button')
      mode = field ? modes.text : hit ? (modes[hit.dataset.cursor ?? 'link'] ?? modes.link) : modes.idle
      if (label.current && label.current.textContent !== mode.label) label.current.textContent = mode.label
      const m = t?.closest?.<HTMLElement>('[data-magnet]') ?? null
      if (m !== magnet) {
        release()
        magnet = m
      }
    }
    const move = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return
      s.tx = e.clientX
      s.ty = e.clientY
      s.seen = 1
      read(e.target as Element | null)
    }
    const press = () => (down = true)
    const lift = () => (down = false)
    const out = () => {
      s.seen = 0
      release()
    }

    const tick = (_: number, delta: number, frame: number) => {
      // Things also move under a still pointer: scrolling, dialogs, the game.
      if (s.seen && frame % 8 === 0) read(document.elementFromPoint(s.tx, s.ty))
      const dt = Math.min(delta / 1000, 0.05)
      let x = s.tx
      let y = s.ty
      if (magnet) {
        const r = magnet.getBoundingClientRect()
        // Measure from where the element rests, not from where the pull has moved it, or it never settles.
        const [dx, dy] = getComputedStyle(magnet).translate.split(' ').map(parseFloat)
        const cx = r.left + r.width / 2 - (dx || 0)
        const cy = r.top + r.height / 2 - (dy || 0)
        magnet.style.setProperty('--px', `${((s.tx - cx) * 0.14).toFixed(1)}px`)
        magnet.style.setProperty('--py', `${((s.ty - cy) * 0.18).toFixed(1)}px`)
        x = s.tx + (cx - s.tx) * 0.16
        y = s.ty + (cy - s.ty) * 0.16
      }
      s.x = damp(s.x, x, 22, dt)
      s.y = damp(s.y, y, 22, dt)
      s.press = damp(s.press, down ? 1 : 0, 24, dt)
      s.size = damp(s.size, mode.size, 15, dt)
      s.round = damp(s.round, mode.round, 15, dt)
      s.fill = damp(s.fill, mode.fill, 14, dt)
      const el = key.current
      if (el) {
        const size = Math.max(0, s.size)
        const depth = Math.min(3 + size * 0.06, 7) * (1 - s.press)
        el.style.opacity = String(s.seen)
        el.style.width = el.style.height = `${size.toFixed(1)}px`
        // Pressed, the key goes down by the height of its own side.
        el.style.transform = `translate3d(${(s.x - size / 2).toFixed(1)}px,${(s.y - size / 2 + (3 - depth)).toFixed(1)}px,0)`
        el.style.setProperty('--round', `${s.round.toFixed(1)}px`)
        el.style.setProperty('--fill', s.fill.toFixed(2))
        el.style.setProperty('--depth', `${depth.toFixed(1)}px`)
      }
      if (label.current) label.current.style.opacity = mode.label ? '1' : '0'
      if (dot.current) {
        dot.current.style.transform = `translate3d(${s.tx}px,${s.ty}px,0)`
        dot.current.style.opacity = String(s.seen * (1 - s.fill) * (mode === modes.text ? 0 : 1))
      }
    }
    window.addEventListener('pointermove', move, { passive: true })
    window.addEventListener('pointerdown', press)
    window.addEventListener('pointerup', lift)
    document.addEventListener('mouseleave', out)
    gsap.ticker.add(tick)
    return () => {
      release()
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerdown', press)
      window.removeEventListener('pointerup', lift)
      document.removeEventListener('mouseleave', out)
      gsap.ticker.remove(tick)
    }
  }, [on])

  if (!on) return null
  return (
    <div ref={box} className="cursor" aria-hidden="true">
      <div ref={key} className="cursor-key"><span ref={label} /></div>
      <div ref={dot} className="cursor-dot" />
    </div>
  )
}
