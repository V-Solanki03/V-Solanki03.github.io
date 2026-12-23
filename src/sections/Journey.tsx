import { useRef } from 'react'
import { journey, type Milestone } from '@/content'
import { useRise } from '@/lib/motion'
import { Headline } from '@/ui/Headline'
import { Outlier } from '@/ui/Outlier'

function Stop({ m, last }: { m: Milestone; last: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  useRise(ref)
  return (
    <section data-station={m.id} className="relative h-[185svh]" aria-labelledby={`${m.id}-title`}>
      <div className="stick">
        <div ref={ref} className="wrap side">
          <p data-rise className="when">{m.when}</p>
          <Headline as="h3" id={`${m.id}-title`} text={m.place} className="h-lg" />
          <p data-rise className="role">{m.role}{m.where && <span>{m.where}</span>}</p>
          <ul className="deeds">
            {m.points.map((p) => <li data-rise key={p}>{p}</li>)}
          </ul>
        </div>
        {m.caption && <p className="caption">{m.caption}</p>}
        {last && <Outlier id="journey" at={['91%', '24%']} tall={['91%', '16%']} />}
      </div>
    </section>
  )
}

export function Journey() {
  return (
    <div id="journey">
      <h2 className="sr-only">Journey</h2>
      {journey.map((m, i) => <Stop key={m.id} m={m} last={i === journey.length - 1} />)}
    </div>
  )
}
