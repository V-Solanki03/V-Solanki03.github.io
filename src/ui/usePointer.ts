import { useEffect } from 'react'
import { audio } from '@/audio/engine'
import { getState } from '@/lib/store'
import { bridge, ripple, stage, TRACE_H, TRACE_W } from '@/scene/stage'

/** Things that go down when you press them. */
const KEYS = 'button:enabled, a[href], input, textarea, label'
/** The browser holds pointermove back until the next picture is due. This one it sends at once, where it exists. */
const SOONEST = (typeof window !== 'undefined' && 'onpointerrawupdate' in window ? 'pointerrawupdate' : 'pointermove') as 'pointermove'

/** Warms the heat map around a point. x and y run from 0 to 1, from the top left. */
function mark(x: number, y: number, amount: number) {
  const cx = x * TRACE_W - 0.5
  const cy = y * TRACE_H - 0.5
  for (let r = Math.max(0, Math.round(cy) - 2); r <= Math.min(TRACE_H - 1, Math.round(cy) + 2); r++) {
    for (let c = Math.max(0, Math.round(cx) - 2); c <= Math.min(TRACE_W - 1, Math.round(cx) + 2); c++) {
      stage.trace[r * TRACE_W + c] += amount * Math.exp(-((c - cx) ** 2 + (r - cy) ** 2) / 1.7)
    }
  }
}

/** Every key on the site is heard from here, as it goes down. Cards in the game have a sound for each outcome instead. */
function press(key: Element) {
  if (!key.matches('.card')) audio.click()
}

/** Hands the pointer to the scene and the sound, and draws the map of the visit shown at the very end. */
export function usePointer() {
  useEffect(() => {
    const { pointer } = stage
    const from = { x: 0, y: 0 }
    let px = 0.5
    let py = 0.5
    let movedAt = 0

    const place = (x: number, y: number) => {
      px = x / window.innerWidth
      py = y / window.innerHeight
      pointer.x = px * 2 - 1
      pointer.y = 1 - py * 2
      movedAt = performance.now()
    }
    const open = () => getState().gate === 'open'
    const move = (e: PointerEvent) => {
      place(e.clientX, e.clientY)
      pointer.active = 1
      if (open()) mark(px, py, 0.3)
    }
    const down = (e: PointerEvent) => {
      place(e.clientX, e.clientY)
      pointer.active = 1
      pointer.down = true
      from.x = e.clientX
      from.y = e.clientY
      if (e.button !== 0) return
      const key = (e.target as Element).closest?.(KEYS)
      if (key) press(key)
      else bridge.play?.(pointer.x, pointer.y, true)
    }
    // From the keyboard there is no pointer, only the click.
    const click = (e: MouseEvent) => {
      const key = e.detail === 0 && (e.target as Element).closest?.(KEYS)
      if (key) press(key)
    }
    // Everything else about the pointer can wait for the next picture. Sound cannot.
    const brush = (e: PointerEvent) => {
      if (audio.state.on) bridge.play?.((e.clientX / window.innerWidth) * 2 - 1, 1 - (e.clientY / window.innerHeight) * 2)
    }
    const up = (e: PointerEvent) => {
      pointer.down = false
      const { gate, project, prompt, keepsake } = getState()
      const tap = Math.hypot(e.clientX - from.x, e.clientY - from.y) < 12
      if (tap && gate === 'open' && !project && !prompt && !keepsake && stage.at.on > 0.15) ripple(stage.at.x, stage.at.y, 0.95, 15, 19)
      if (tap && open()) mark(px, py, 2)
      if (e.pointerType !== 'mouse') pointer.active = 0
    }
    const leave = () => {
      pointer.active = 0
      pointer.down = false
    }
    // Scrolling by touch ends the pointer events, but not these.
    const swipe = (e: TouchEvent) => {
      const t = e.touches[0]
      if (t && open()) mark(t.clientX / window.innerWidth, t.clientY / window.innerHeight, 0.4)
    }
    // Resting somewhere counts as well, for a few seconds.
    const rest = window.setInterval(() => {
      if (pointer.active && open() && !document.hidden && performance.now() - movedAt < 4000) mark(px, py, 0.35)
    }, 120)

    window.addEventListener('pointermove', move, { passive: true })
    window.addEventListener(SOONEST, brush, { passive: true })
    window.addEventListener('pointerdown', down, { passive: true, capture: true })
    window.addEventListener('click', click, true)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', leave)
    window.addEventListener('blur', leave)
    window.addEventListener('touchmove', swipe, { passive: true })
    document.addEventListener('mouseleave', leave)
    return () => {
      window.clearInterval(rest)
      window.removeEventListener('pointermove', move)
      window.removeEventListener(SOONEST, brush)
      window.removeEventListener('pointerdown', down, true)
      window.removeEventListener('click', click, true)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', leave)
      window.removeEventListener('blur', leave)
      window.removeEventListener('touchmove', swipe)
      document.removeEventListener('mouseleave', leave)
    }
  }, [])
}
