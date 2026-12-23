import { useRef } from 'react'
import { audio } from '@/audio/engine'
import { keepShape, OUTLIERS } from '@/lib/actions'
import { finePointer } from '@/lib/device'
import { scrollTo, useRise } from '@/lib/motion'
import { useApp } from '@/lib/store'
import { Action } from '@/ui/Action'
import { Headline } from '@/ui/Headline'

/** The visit itself, drawn: the bars stand tallest where the pointer spent its time. */
export function Ending() {
  const ref = useRef<HTMLDivElement>(null)
  const found = useApp((s) => s.outliers.length)
  useRise(ref, 'top 70%')
  const left = OUTLIERS.length - found
  return (
    <section data-station="end" className="relative h-[190svh]" aria-labelledby="end-title">
      <div className="stick">
        <div ref={ref} className="wrap ending">
          <Headline id="end-title" text="You left a shape too." className="h-lg" />
          <p data-rise className="body max-w-[58ch]">
            A heat map of where your {finePointer ? 'pointer' : 'finger'} went on this visit. It was drawn in your browser and sent nowhere.
          </p>
          <div data-rise className="flex flex-wrap justify-center gap-3">
            <Action onClick={() => void keepShape()}>Save it as a picture</Action>
            <Action quiet onClick={() => { audio.click(); scrollTo(0, { duration: 2.6 }) }}>Back to the start</Action>
          </div>
          <p data-rise className="colophon">
            {left > 0
              ? `${left === OUTLIERS.length ? 'Five' : left} ${left === 1 ? 'green bar is' : 'green bars are'} still hiding on the way up.`
              : 'You found all five green bars.'}{' '}
            Every sound here is made live in your browser.
          </p>
        </div>
      </div>
    </section>
  )
}
