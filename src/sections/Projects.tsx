import { useEffect, useRef, useState } from 'react'
import { audio } from '@/audio/engine'
import { projects, type Project } from '@/content'
import { reducedMotion } from '@/lib/device'
import { clamp } from '@/lib/math'
import { gsap, growLetters, raiseBlocks, scrollTo, useTicker } from '@/lib/motion'
import { setState, useApp } from '@/lib/store'
import { ripple, stage } from '@/scene/stage'
import { Action } from '@/ui/Action'
import { Headline } from '@/ui/Headline'
import { Tile } from '@/ui/Tile'

const open = (p: Project) => {
  audio.pop()
  if (stage.at.on > 0.3) ripple(stage.at.x, stage.at.y, 1.2)
  setState({ project: p.id })
}

export function Projects() {
  const section = useRef<HTMLElement>(null)
  const info = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState(0)
  const live = useRef(0)
  const openId = useApp((s) => s.project)
  const here = useApp((s) => s.section === 'projects')
  const p = projects[active]

  useTicker(() => {
    const i = Math.round(clamp(stage.local.projects ?? 0) * (projects.length - 1))
    if (i === live.current) return
    live.current = i
    stage.project = i
    setActive(i)
    if (here) audio.shift(i)
  }, [here])

  useEffect(() => {
    if (reducedMotion || !info.current) return
    const tl = gsap.timeline()
    growLetters(tl, info.current.querySelectorAll('.ch'), 0)
    raiseBlocks(tl, info.current.querySelectorAll('[data-swap]'), 0.12)
    return () => {
      tl.progress(1).kill()
    }
  }, [active])

  const go = (i: number) => {
    const el = section.current
    if (!el) return
    const n = clamp(i, 0, projects.length - 1)
    const top = el.getBoundingClientRect().top + window.scrollY
    scrollTo(top + (n / (projects.length - 1)) * (el.offsetHeight - window.innerHeight), { duration: 0.9 })
  }

  useEffect(() => {
    if (!here) return
    const key = (e: KeyboardEvent) => {
      if (openId || (e.target as HTMLElement).closest?.('input, textarea')) return
      if (e.key === 'ArrowRight') go(live.current + 1)
      if (e.key === 'ArrowLeft') go(live.current - 1)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })

  // Swipe sideways for the next one.
  const swipe = useRef({ x: 0, y: 0, on: false })

  return (
    <section
      id="projects" ref={section} data-station="projects" aria-labelledby="projects-title"
      className="relative" style={{ height: `${100 + projects.length * 62}svh` }}
      onPointerDown={(e) => { if (e.pointerType !== 'mouse') swipe.current = { x: e.clientX, y: e.clientY, on: true } }}
      onPointerUp={(e) => {
        const s = swipe.current
        if (!s.on) return
        s.on = false
        const dx = e.clientX - s.x
        if (Math.abs(dx) > 46 && Math.abs(dx) > Math.abs(e.clientY - s.y) * 1.4) go(live.current - Math.sign(dx))
      }}
    >
      <div className="stick">
        <h2 id="projects-title" className="projects-title">Projects</h2>
        <button type="button" id="shape-hit" className="shape-hit" tabIndex={-1} aria-hidden="true" data-cursor="open" onClick={() => open(p)} />
        <div className="wrap project-info">
          <div ref={info} key={p.id}>
            <Headline as="h3" text={p.name} className="h-lg" />
            <p data-swap className="body mt-3 max-w-[46ch]">{p.summary}</p>
            <p data-swap className="tech">{p.tech.join(', ')}</p>
          </div>
          <div className="project-tools">
            <div className="tiles" role="group" aria-label="Choose a project">
              {projects.map((x, i) => (
                <button
                  key={x.id} type="button" className="tile" aria-label={x.name} title={x.name} data-cursor="link"
                  aria-current={i === active || undefined} onPointerEnter={(e) => { if (e.pointerType === 'mouse') audio.hover() }} onClick={() => go(i)}
                >
                  <Tile id={x.id} index={i} />
                </button>
              ))}
            </div>
            <p className="sr-only" aria-live="polite">Project {active + 1} of {projects.length}</p>
            <div className="flex flex-wrap gap-3">
              <Action onClick={() => open(p)}>Open project</Action>
              {p.github && <Action quiet href={p.github}>GitHub</Action>}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
