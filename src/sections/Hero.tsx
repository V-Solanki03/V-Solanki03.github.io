import { useEffect, useRef, useState } from 'react'
import { audio } from '@/audio/engine'
import { profile } from '@/content'
import { writeOnField } from '@/lib/actions'
import { reducedMotion } from '@/lib/device'
import { gsap, growLetters, raiseBlocks, scrollTo } from '@/lib/motion'
import { useApp } from '@/lib/store'
import { Action } from '@/ui/Action'
import { Headline } from '@/ui/Headline'

/** What you type here comes up in the bars, in place of the name. */
function Slot() {
  const [text, setText] = useState('')
  const timer = useRef(0)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  const show = (t: string) => {
    window.clearTimeout(timer.current)
    writeOnField(t.trim(), false, 6000)
    timer.current = window.setTimeout(() => writeOnField(''), 6000)
  }
  return (
    <div className="slot">
      <label htmlFor="slot">Type a word and the bars write it</label>
      <input
        id="slot" value={text} maxLength={18} placeholder="Your name" autoComplete="off" spellCheck={false}
        onChange={(e) => { audio.key(); setText(e.target.value); show(e.target.value) }}
        onFocus={() => text && show(text)}
        onBlur={() => { window.clearTimeout(timer.current); writeOnField('') }}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === 'Escape') e.currentTarget.blur() }}
      />
    </div>
  )
}

export function Hero() {
  const root = useRef<HTMLElement>(null)
  const gate = useApp((s) => s.gate)

  useEffect(() => {
    const ctx = gsap.context(() => {
      // Nothing shows through the opening screen.
      if (gate === 'closed') gsap.set('.hero-copy', { opacity: 0 })
      if (gate === 'opening' && !reducedMotion) {
        gsap.set('.hero-copy', { opacity: 1 })
        const tl = gsap.timeline({ delay: 1.75 })
        growLetters(tl, root.current!.querySelectorAll('.ch'), 0)
        raiseBlocks(tl, root.current!.querySelectorAll('[data-rise]'), 0.25)
        gsap.set(root.current!.querySelectorAll('.ch'), { scaleY: 0 })
        gsap.set(root.current!.querySelectorAll('[data-rise]'), { clipPath: 'inset(-10% -10% 100% -10%)' })
      }
    }, root)
    // Keep the end state of the opening once it has played.
    return () => {
      if (gate === 'closed') ctx.revert()
    }
  }, [gate])

  return (
    <section id="home" ref={root} data-station="hero" className="hero">
      {/* The name itself is built from bars, in scene/shapes.ts. */}
      <h1 className="sr-only">{profile.firstName} {profile.lastName}</h1>
      <div className="wrap hero-copy">
        <div>
          <Headline as="p" text={profile.line} className="hero-line" />
          <p data-rise className="body">{profile.intro}</p>
        </div>
        <div className="hero-tools">
          <div data-rise><Slot /></div>
          <div data-rise className="flex flex-wrap gap-3">
            <Action href="#projects" onClick={(e) => { e.preventDefault(); scrollTo('projects') }}>See the work</Action>
            <Action quiet href="#contact" onClick={(e) => { e.preventDefault(); scrollTo('contact') }}>Get in touch</Action>
          </div>
        </div>
      </div>
    </section>
  )
}
