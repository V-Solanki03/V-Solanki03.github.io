import { useEffect, useRef } from 'react'
import { audio } from '@/audio/engine'
import { framed, reducedMotion } from '@/lib/device'
import { gsap } from '@/lib/motion'
import { getState, setState, useApp } from '@/lib/store'
import { ripple, stage } from '@/scene/stage'
import { Action } from '@/ui/Action'

/** When the pressed bar is all the way in, in seconds from the press. */
const LANDS = 0.4

/** The opening: a flat field with one bar standing. Press it and the name comes up. */
export function Gate() {
  const gate = useApp((s) => s.gate)
  const ready = useApp((s) => s.sceneReady)
  const root = useRef<HTMLDivElement>(null)

  const open = (withSound: boolean) => {
    if (getState().gate !== 'closed') return
    const pressed = performance.now()
    const still = reducedMotion || !ready
    // The opening does not wait for this: some devices take a while to start playing.
    if (withSound) {
      void audio.start().then(() => {
        audio.click()
        audio.open(still ? 0 : LANDS - (performance.now() - pressed) / 1000)
      })
    }
    setState({ gate: 'opening' })
    const done = () => {
      stage.gate = 1
      stage.reveal = 1
      setState({ gate: 'open' })
    }
    if (still) return done()
    gsap.killTweensOf(stage)
    gsap.to(root.current, { opacity: 0, duration: 0.3, ease: 'power2.in' })
    gsap
      .timeline({ onComplete: done })
      // A breath up, then all the way in.
      .to(stage, { key: 1.12, duration: 0.16, ease: 'power2.out' }, 0)
      .to(stage, { key: -0.16, duration: LANDS - 0.16, ease: 'power3.in' }, 0.16)
      .to(stage, { reveal: 1, duration: 2, ease: 'power2.inOut' }, LANDS)
      .to(stage, { gate: 1, duration: 2.7, ease: 'power3.inOut' }, LANDS + 0.02)
      .call(() => ripple(0, 0, 0.7, 34, 26), undefined, 1.5)
  }

  useEffect(() => {
    if (gate !== 'closed') return
    const key = (e: KeyboardEvent) => {
      const idle = document.activeElement === root.current || document.activeElement === document.body
      if (e.key === 'Escape' || e.key === 'ArrowDown' || (e.key === 'Enter' && idle)) open(false)
    }
    const wheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) > 20 && getState().sceneReady) open(false)
    }
    // Sandboxed previews refuse focus until the visitor clicks.
    if (!framed && document.activeElement === document.body) root.current?.focus({ preventScroll: true })
    window.addEventListener('keydown', key)
    window.addEventListener('wheel', wheel, { passive: true })
    return () => {
      window.removeEventListener('keydown', key)
      window.removeEventListener('wheel', wheel)
    }
  })

  const lean = (to: number) => {
    if (gate === 'closed' && !reducedMotion) gsap.to(stage, { key: to, duration: 0.5, ease: 'back.out(3)', overwrite: 'auto' })
  }

  if (gate === 'open') return null
  return (
    <div ref={root} className="gate" data-ready={ready || undefined} role="dialog" aria-label="Welcome" tabIndex={-1}>
      <button
        type="button" className="gate-key" tabIndex={-1} aria-hidden="true" data-cursor="press"
        onPointerEnter={() => lean(1.1)} onPointerLeave={() => lean(1)} onPointerDown={() => lean(0.5)} onClick={() => open(false)}
      />
      <p className="gate-line display">Varun Solanki</p>
      <div className="gate-foot">
        <p>Press the bar, and the rest takes shape.</p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Action onClick={() => open(true)}>Press with sound</Action>
          <Action quiet onClick={() => open(false)}>Press without sound</Action>
        </div>
      </div>
    </div>
  )
}
