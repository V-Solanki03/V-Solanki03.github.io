import { useEffect, useRef, useState } from 'react'
import { audio } from '@/audio/engine'
import { projects, skillGroups } from '@/content'
import { reducedMotion } from '@/lib/device'
import { damp } from '@/lib/math'
import { useRise, useTicker } from '@/lib/motion'
import { setState, useApp } from '@/lib/store'
import { pin } from '@/scene/anchors'
import { stationOf } from '@/scene/director'
import { drive } from '@/scene/drive'
import { districtAt, skillsSeat, towerHeight, towers } from '@/scene/shapes'
import { stage } from '@/scene/stage'
import { Headline } from '@/ui/Headline'
import { Outlier } from '@/ui/Outlier'

const STATION = stationOf('skills')
const FULL = Math.PI * 2

/** A group's name, standing over its towers. */
function Flag({ g, active, dim, onPick }: { g: number; active: boolean; dim: boolean; onPick: () => void }) {
  const ref = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const [x, y] = districtAt(g)
    const top = Math.max(...towers.filter((t) => t.group === g).map((t) => towerHeight(t, -1, '')))
    return pin({
      el: ref.current!,
      at: (o) => {
        const seat = skillsSeat(drive.field.spec)
        o.set(seat.x + (x * seat.size) / 2, seat.y + (y * seat.size) / 2, (stage.group < 0 || stage.group === g ? top : 0.3) + 0.5)
        return Math.abs(stage.t - STATION) < 0.3
      },
      place: (el, x, y, depth) => {
        el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) translate(-50%,-100%)`
        el.style.zIndex = String(Math.round(1000 - depth * 10))
      },
    })
  }, [g])
  return (
    <button ref={ref} type="button" tabIndex={-1} aria-hidden="true" className="cluster" data-active={active || undefined} data-dim={dim || undefined} data-cursor="link" onPointerEnter={() => audio.hover()} onClick={onPick}>
      {skillGroups[g].name}
    </button>
  )
}

export function Skills() {
  const ref = useRef<HTMLDivElement>(null)
  const area = useRef<HTMLDivElement>(null)
  const [group, setGroup] = useState<number>(-1)
  const [skill, setSkill] = useState<string | null>(null)
  const flat = useApp((s) => s.flat)
  const target = useRef<number | null>(null)
  const drag = useRef({ on: false, x: 0, moved: 0 })
  useRise(ref)

  const pickSkill = (s: string | null) => {
    setSkill(s)
    stage.skill = s ?? ''
  }
  const choose = (g: number) => {
    const next = g === group ? -1 : g
    audio.click()
    setGroup(next)
    pickSkill(null)
    stage.group = next
    if (next >= 0) {
      // Turn the short way until the group faces you.
      const [x, y] = districtAt(next)
      const want = Math.atan2(x, -y)
      target.current = want + Math.round((stage.turn - want) / FULL) * FULL
    } else target.current = null
  }

  useTicker((_, dt) => {
    if (Math.abs(stage.t - STATION) > 1 || drag.current.on) return
    if (target.current !== null) {
      stage.turn = reducedMotion ? target.current : damp(stage.turn, target.current, 4, dt)
      stage.turnSpeed = 0
    } else {
      stage.turnSpeed = damp(stage.turnSpeed, reducedMotion ? 0 : 0.09, 1.4, dt)
      stage.turn += stage.turnSpeed * dt
    }
  }, [])

  const using = projects.filter((p) => (skill ? p.skills.includes(skill) : group >= 0 && p.skills.some((s) => skillGroups[group].skills.includes(s))))

  return (
    <section id="skills" data-station="skills" className="relative h-[200svh]" aria-labelledby="skills-title">
      <div className="stick">
        <div
          ref={area}
          className="orbit"
          data-cursor={flat ? undefined : 'drag'}
          onPointerDown={(e) => {
            drag.current = { on: true, x: e.clientX, moved: 0 }
            if (e.pointerType === 'mouse') e.currentTarget.setPointerCapture(e.pointerId)
          }}
          onPointerMove={(e) => {
            const d = drag.current
            if (!d.on) return
            const dx = e.clientX - d.x
            d.moved += Math.abs(dx)
            if (d.moved > 4) target.current = null
            stage.turn -= dx * 0.006
            stage.turnSpeed = -dx * 0.24
            d.x = e.clientX
          }}
          onPointerUp={() => (drag.current.on = false)}
          onPointerCancel={() => (drag.current.on = false)}
        />
        <div className="clusters">
          {skillGroups.map((g, i) => <Flag key={g.id} g={i} active={group === i} dim={group >= 0 && group !== i} onPick={() => choose(i)} />)}
        </div>
        <div ref={ref} className="wrap side">
          <Headline id="skills-title" text="What I work with" className="h-lg" />
          <ul data-rise className="groups">
            {skillGroups.map((g, i) => (
              <li key={g.id} data-open={group === i || undefined}>
                <button type="button" aria-expanded={group === i} data-cursor="link" onPointerEnter={() => audio.hover()} onClick={() => choose(i)}>
                  {g.name}
                </button>
                <div className="fold" inert={group !== i}>
                  <div>
                    <ul className="skills">
                      {g.skills.map((s) => {
                        const n = projects.filter((p) => p.skills.includes(s)).length
                        return (
                          <li key={s}>
                            <button type="button" aria-pressed={skill === s} data-cursor="link" onClick={() => { audio.click(); pickSkill(skill === s ? null : s) }}>
                              {s}{n > 0 && <sup title={`Used in ${n} of the projects here`}>{n}</sup>}
                            </button>
                          </li>
                        )
                      })}
                    </ul>
                  </div>
                </div>
              </li>
            ))}
          </ul>
          <p data-rise className="used" aria-live="polite">
            {group < 0 ? (
              <>Each tower is a skill. {flat ? 'The hotter' : 'The taller'} it is, the more of the projects below use it.{!flat && ' Drag to turn the field.'}</>
            ) : using.length ? (
              <>
                {skill ?? skillGroups[group].name} in use:{' '}
                {using.map((p, i) => (
                  <span key={p.id}>
                    <button type="button" className="inline-link" data-cursor="link" onClick={() => { audio.click(); setState({ project: p.id }) }}>{p.name}</button>
                    {i < using.length - 1 ? ', ' : ''}
                  </span>
                ))}
              </>
            ) : (
              `${skill} is on my resume, but none of the projects below use it.`
            )}
          </p>
        </div>
        <Outlier id="skills" at={['94%', '74%']} tall={['90%', 'calc(100% - 330px)']} />
      </div>
    </section>
  )
}
