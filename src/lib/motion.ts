import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'
import { useEffect, type RefObject } from 'react'
import { reducedMotion } from './device'

gsap.registerPlugin(ScrollTrigger)

let lenis: Lenis | null = null

export function startScroll() {
  if (reducedMotion || lenis) return () => {}
  lenis = new Lenis({ lerp: 0.105, wheelMultiplier: 0.95 })
  lenis.on('scroll', ScrollTrigger.update)
  const raf = (t: number) => lenis?.raf(t * 1000)
  gsap.ticker.add(raf)
  gsap.ticker.lagSmoothing(0)
  return () => {
    gsap.ticker.remove(raf)
    lenis?.destroy()
    lenis = null
  }
}

export function lockScroll(locked: boolean) {
  document.documentElement.classList.toggle('is-locked', locked)
  if (locked) lenis?.stop()
  else lenis?.start()
}

export function scrollTo(target: string | number | HTMLElement, options: { immediate?: boolean; duration?: number } = {}) {
  const el = typeof target === 'string' ? document.getElementById(target) : null
  const to = typeof target === 'number' ? target : (el ?? (target as HTMLElement))
  if (typeof target === 'string' && !el) return
  if (lenis) {
    const from = window.scrollY
    const y = typeof to === 'number' ? to : to.getBoundingClientRect().top + from
    // Long jumps take a little longer, so the flight stays readable.
    const far = Math.abs(y - from) / window.innerHeight
    lenis.scrollTo(y, {
      immediate: options.immediate,
      duration: options.duration ?? Math.min(2.8, 1 + far * 0.13),
      easing: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
      force: true,
    })
  } else if (typeof to === 'number') window.scrollTo(0, to)
  else to.scrollIntoView()
}

/** Runs a callback every animation frame while the component is mounted. */
export function useTicker(fn: (time: number, dt: number) => void, deps: unknown[] = []) {
  useEffect(() => {
    const cb = (time: number, delta: number) => fn(time, Math.min(delta / 1000, 0.05))
    gsap.ticker.add(cb)
    return () => gsap.ticker.remove(cb)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
}

/**
 * The site's one entrance: things are pushed up, like the bars behind them.
 * [data-letters] holds split letters that grow from their baseline (see
 * ui/Headline). [data-rise] slides a block up out of the line it stands on.
 */
export function useRise(ref: RefObject<HTMLElement | null>, start = 'top 58%') {
  useEffect(() => {
    const root = ref.current
    if (!root || reducedMotion) return
    const ctx = gsap.context(() => {
      const letters = gsap.utils.toArray<HTMLElement>('[data-letters] .ch', root)
      const blocks = gsap.utils.toArray<HTMLElement>('[data-rise]', root)
      const tl = gsap.timeline({ scrollTrigger: { trigger: root, start, toggleActions: 'play none none reverse' } })
      if (letters.length) growLetters(tl, letters, 0)
      if (blocks.length) raiseBlocks(tl, blocks, letters.length ? 0.2 : 0)
    }, root)
    return () => ctx.revert()
  }, [ref, start])
}

export function growLetters(tl: gsap.core.Timeline, letters: ArrayLike<Element>, at: number) {
  return tl.fromTo(letters, { scaleY: 0, scaleX: 0.8 }, { scaleY: 1, scaleX: 1, duration: 0.7, ease: 'back.out(2.4)', stagger: { amount: Math.min(0.5, letters.length * 0.018) }, clearProps: 'transform' }, at)
}
export function raiseBlocks(tl: gsap.core.Timeline, blocks: ArrayLike<Element>, at: number) {
  return tl.fromTo(blocks, { y: 34, clipPath: 'inset(-10% -10% 100% -10%)' }, { y: 0, clipPath: 'inset(-10% -10% -30% -10%)', duration: 0.6, ease: 'power3.out', stagger: 0.07, clearProps: 'transform,clipPath' }, at)
}

export { gsap, ScrollTrigger }
