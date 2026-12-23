import { useEffect, useRef, useState } from 'react'
import { audio } from '@/audio/engine'
import { projects } from '@/content'
import { reducedMotion } from '@/lib/device'
import { gsap, growLetters, raiseBlocks } from '@/lib/motion'
import { setState, useApp } from '@/lib/store'
import { galleryRow, rooms } from '@/scene/rooms'
import { stage } from '@/scene/stage'
import { Action } from './Action'
import { Cover } from './Cover'
import { Headline } from './Headline'
import { Modal } from './Modal'

/** Project details, on a page in the project's own colour. It grows out of the shape you pressed. */
export function ProjectSheet() {
  const id = useApp((s) => s.project)
  const project = projects.find((p) => p.id === id)
  const root = useRef<HTMLDivElement>(null)
  const small = useRef('inset(50% round 24px)')
  const [shot, setShot] = useState(0)

  useEffect(() => {
    setShot(0)
    const el = root.current
    if (!project || !el) return
    const r = document.getElementById('shape-hit')?.getBoundingClientRect()
    const near = r && r.width > 0 && r.top < innerHeight && r.bottom > 0
    const x = near ? r.left + r.width / 2 : innerWidth / 2
    const y = near ? r.top + r.height / 2 : innerHeight / 2
    small.current = `inset(${y}px ${innerWidth - x}px ${innerHeight - y}px ${x}px round 26px)`
    const uncover = () => {
      stage.covered = false
    }
    if (reducedMotion) {
      el.style.clipPath = 'none'
      stage.covered = true
      return uncover
    }
    const tl = gsap.timeline()
    tl.fromTo(el, { clipPath: small.current }, {
      clipPath: 'inset(0px 0px 0px 0px round 0px)', duration: 0.75, ease: 'expo.inOut',
      onComplete: () => {
        el.style.clipPath = 'none'
        stage.covered = true
      },
    })
    growLetters(tl, el.querySelectorAll('.ch'), 0.42)
    raiseBlocks(tl, el.querySelectorAll('[data-in]'), 0.5)
    return () => {
      tl.kill()
      uncover()
    }
  }, [project])

  if (!project) return null
  const close = () => {
    audio.close()
    stage.covered = false
    const el = root.current
    if (reducedMotion || !el) return setState({ project: null })
    gsap.killTweensOf(el)
    gsap.fromTo(el, { clipPath: 'inset(0px 0px 0px 0px round 0px)' }, { clipPath: small.current, duration: 0.5, ease: 'expo.inOut', onComplete: () => setState({ project: null }) })
  }
  const i = projects.indexOf(project)
  const next = projects[(i + 1) % projects.length]
  const { ramp } = rooms[galleryRow(i)]

  return (
    <div ref={root} className="sheet-clip" key={project.id} style={{ '--paper': ramp[3], '--signal': ramp[1], background: ramp[3] } as React.CSSProperties}>
      <Modal label={project.name} onClose={close} className="sheet">
        <button type="button" className="close" aria-label="Close project" data-cursor="link" data-magnet onClick={close}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" /></svg>
        </button>
        <div className="sheet-grid">
          <figure data-in>
            <div className="sheet-image"><Cover project={project} index={shot} /></div>
            {project.images && project.images.length > 1 && (
              <div className="thumbs">
                {project.images.map((im, k) => (
                  <button key={im.src} type="button" aria-label={`Show image ${k + 1}`} aria-pressed={shot === k} data-cursor="link" onClick={() => { audio.click(); setShot(k) }}>
                    <img src={im.src} alt="" />
                  </button>
                ))}
              </div>
            )}
            {project.images && <figcaption>Screenshot from the repository.</figcaption>}
            {!project.images && project.drawing && <figcaption>A drawing of how it works, not a screenshot.</figcaption>}
          </figure>
          <div>
            <Headline as="h2" text={project.name} className="h-lg" />
            <p data-in className="lede">{project.summary}</p>
            <h3 data-in>The problem</h3>
            <p data-in>{project.problem}</p>
            <h3 data-in>What it does</h3>
            <ul className="deeds">{project.how.map((h) => <li data-in key={h}>{h}</li>)}</ul>
            <h3 data-in>Built with</h3>
            <p data-in>{project.tech.join(', ')}</p>
            <div data-in className="mt-7 flex flex-wrap items-center gap-3">
              {project.live && <Action href={project.live}>Open live version</Action>}
              {project.github && <Action href={project.github}>View on GitHub</Action>}
              <Action quiet onClick={() => { audio.pop(); setState({ project: next.id }) }}>Next: {next.name}</Action>
            </div>
            {project.note && <p data-in className="note">{project.note}</p>}
          </div>
        </div>
      </Modal>
    </div>
  )
}
