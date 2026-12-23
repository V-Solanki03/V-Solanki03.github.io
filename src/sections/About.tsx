import { useRef, useState } from 'react'
import { audio } from '@/audio/engine'
import { about } from '@/content'
import { clamp } from '@/lib/math'
import { scrollTo, useRise, useTicker } from '@/lib/motion'
import { getState } from '@/lib/store'
import { stage } from '@/scene/stage'
import { Headline } from '@/ui/Headline'
import { Outlier } from '@/ui/Outlier'

const { mess, ask } = about

export function About() {
  const one = useRef<HTMLDivElement>(null)
  const two = useRef<HTMLDivElement>(null)
  const room = useRef<HTMLElement>(null)
  const [open, setOpen] = useState(0)
  useRise(one)
  useRise(two)

  useTicker(() => {
    const i = Math.min(ask.questions.length - 1, Math.floor(clamp(stage.local.ask ?? 0) * ask.questions.length))
    if (i === stage.question) return
    stage.question = i
    setOpen(i)
    if (getState().section === 'about') audio.shift(i)
  }, [])

  const go = (i: number) => {
    const el = room.current
    if (!el) return
    audio.click()
    const top = el.getBoundingClientRect().top + window.scrollY
    scrollTo(top + ((i + 0.5) / ask.questions.length) * (el.offsetHeight - window.innerHeight), { duration: 0.8 })
  }

  return (
    <div id="about">
      <section data-station="mess" className="relative h-[190svh]" aria-labelledby="mess-title">
        <div className="stick grid place-items-center">
          <div ref={one} className="wrap max-w-[62rem] text-center">
            <Headline id="mess-title" text={mess.title} className="h-xl mx-auto max-w-[12ch]" />
            <p data-rise className="lede mx-auto max-w-[44ch]">{mess.body}</p>
          </div>
          <Outlier id="about" at={['83%', '24%']} />
        </div>
      </section>

      <section ref={room} data-station="ask" className="relative h-[330svh]" aria-labelledby="ask-title">
        <div className="stick">
          <div ref={two} className="wrap side">
            <Headline id="ask-title" text={ask.title} className="h-lg" />
            <p data-rise className="lede">{ask.body}</p>
            <ol data-rise className="asks">
              {ask.questions.map((x, i) => (
                <li key={x.q} data-open={open === i || undefined}>
                  <button type="button" aria-expanded={open === i} data-cursor="link" onPointerEnter={() => audio.hover()} onClick={() => go(i)}>{x.q}</button>
                  <div className="fold" inert={open !== i}><div><p>{x.a}</p></div></div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>
    </div>
  )
}
