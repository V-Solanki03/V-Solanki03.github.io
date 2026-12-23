import { useEffect, useRef, useState } from 'react'
import { audio } from '@/audio/engine'
import { certifications, results } from '@/content'
import { reducedMotion } from '@/lib/device'
import { clamp, damp } from '@/lib/math'
import { scrollTo, useRise, useTicker } from '@/lib/motion'
import { useApp } from '@/lib/store'
import { blocksFor } from '@/scene/shapes'
import { stage } from '@/scene/stage'
import { Headline } from '@/ui/Headline'
import { Outlier } from '@/ui/Outlier'

const plain = new Intl.NumberFormat('en-US')

export function Results() {
  const ref = useRef<HTMLDivElement>(null)
  const certs = useRef<HTMLDivElement>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const number = useRef<HTMLSpanElement>(null)
  const [active, setActive] = useState(0)
  const live = useRef(0)
  const shown = useRef(0)
  const here = useApp((s) => s.section === 'results')
  useRise(ref)
  useRise(certs, 'top 78%')

  useEffect(() => {
    if (!here) shown.current = 0
  }, [here])

  useTicker((_, dt) => {
    const el = scroller.current
    if (!el) return
    if (!here) return
    const r = el.getBoundingClientRect()
    const p = clamp(-r.top / Math.max(1, r.height - window.innerHeight))
    const i = Math.min(results.length - 1, Math.floor(p * results.length))
    if (i !== live.current) {
      live.current = i
      setActive(i)
      stage.result = i
      audio.shift(i)
    }
    const res = results[live.current]
    shown.current = reducedMotion ? res.value : damp(shown.current, res.value, 5, dt)
    if (Math.abs(shown.current - res.value) < 0.6) shown.current = res.value
    if (number.current) {
      const text = plain.format(Math.round(shown.current)) + res.suffix
      if (number.current.textContent !== text) number.current.textContent = text
    }
  }, [here])

  const go = (i: number) => {
    const el = scroller.current
    if (!el) return
    const top = el.getBoundingClientRect().top + window.scrollY
    scrollTo(top + ((i + 0.5) / results.length) * (el.offsetHeight - window.innerHeight), { duration: 0.8 })
  }
  const r = results[active]

  return (
    <section id="results" data-station="results" aria-labelledby="results-title">
      <div ref={scroller} className="relative h-[290svh]">
        <div className="stick">
          <div ref={ref} className="wrap side">
            <Headline id="results-title" text="Results, drawn to scale" className="h-lg" />
            <p data-rise className="body mt-4 max-w-[40ch]">Here are a hundred blocks. Each result raises its true share of them.</p>
            <div data-rise className="figure" aria-hidden="true">
              <span ref={number}>0</span>
              <p>{r.label}<small>{r.source}. {blocksFor(active)} blocks up{r.suffix === '%' ? '' : ', one for every 100'}.</small></p>
            </div>
            <ol data-rise className="result-list">
              {results.map((x, i) => (
                <li key={x.id}>
                  <button type="button" aria-pressed={active === i} data-cursor="link" onPointerEnter={() => audio.hover()} onClick={() => go(i)}>
                    <b>{plain.format(x.value)}{x.suffix}</b> {x.label}
                  </button>
                </li>
              ))}
            </ol>
          </div>
          <Outlier id="results" at={['90%', '82%']} tall={['90%', 'calc(100% - 318px)']} />
        </div>
      </div>
      <div ref={certs} className="wrap certs">
        <Headline as="h3" text="Certified along the way" className="h-md" />
        <ul>
          {certifications.map((c) => (
            <li data-rise key={c.name}>
              <strong>{c.name}</strong>
              <span>{c.issuer}, {c.year}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
