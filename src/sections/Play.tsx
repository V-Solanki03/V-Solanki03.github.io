import { useCallback, useEffect, useRef, useState } from 'react'
import { audio } from '@/audio/engine'
import { site } from '@/config/site'
import { handPace, newGame, PENALTY_MS, pick, start, tick, type Game } from '@/game/engine'
import { reducedMotion } from '@/lib/device'
import { damp, seeded, shuffle } from '@/lib/math'
import { useRise, useTicker } from '@/lib/motion'
import { load, save } from '@/lib/storage'
import { useApp } from '@/lib/store'
import { pin } from '@/scene/anchors'
import { stationOf } from '@/scene/director'
import { drive } from '@/scene/drive'
import { ripple, stage } from '@/scene/stage'
import { Action } from '@/ui/Action'
import { Headline } from '@/ui/Headline'

const STATION = stationOf('play')
/** The size of the job the player's pace is compared with. */
const JOB = 10_000
const REPO = 'https://github.com/V-Solanki03/RoadRacerJS'
const plain = new Intl.NumberFormat('en-US')

/** One raised pad: where it wants to be, and how it drifts around that spot. In world units. */
type Body = { x: number; y: number; tx: number; ty: number; phase: number; mergeAt: number; up: number }
const bodies: Body[] = stage.nodes.map((_, i) => ({ x: 0, y: 0, tx: 0, ty: 0, phase: i * 1.7, mergeAt: 0, up: 0 }))
/** Cards float level with the top of their pads. */
const PAD = 0.95
/** How much smaller the view is up there than on the floor. */
const near = () => 1 - PAD / (drive.field.spec.vh / 2 / Math.tan(Math.PI / 12))

/** Scatters n pads over the free part of the screen, never on top of each other. */
function layout(n: number, seed: number) {
  const w = window.innerWidth
  const h = window.innerHeight
  const top = w < 640 ? 132 : 126
  const bottom = 128
  const side = w < 640 ? 8 : 56
  const cols = Math.max(2, Math.min(6, Math.round(Math.sqrt((n * (w - side * 2)) / (h - top - bottom) / 1.7))))
  const rows = Math.ceil(n / cols)
  const cw = (w - side * 2) / cols
  const ch = (h - top - bottom) / rows
  const r = seeded(seed + 11)
  const cells = shuffle(Array.from({ length: cols * rows }, (_, i) => i), r).slice(0, n)
  const { vh } = drive.field.spec
  const vw = (vh * w) / h
  const k = near()
  return cells.map((cell) => {
    const room = Math.max(0, cw - 160)
    const px = side + ((cell % cols) + 0.5) * cw + (r() - 0.5) * room * 0.75
    const py = top + (Math.floor(cell / cols) + 0.5) * ch + (r() - 0.5) * Math.max(0, ch - 58) * 0.7
    return [(px / w - 0.5) * vw * k, (0.5 - py / h) * vh * k] as const
  })
}

function Card({ i, name, picked, wrong, gone, onPick }: { i: number; name: string; picked: boolean; wrong: boolean; gone: boolean; onPick: (i: number) => void }) {
  const ref = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const el = ref.current!
    // The pad is as big as the card that rides on it.
    const unit = drive.field.spec.vh / window.innerHeight
    stage.nodes[i].half = [(el.offsetWidth / 2 + 9) * unit, (el.offsetHeight / 2 + 7) * unit]
    return pin({
      el,
      at: (o) => {
        o.set(bodies[i].x, bodies[i].y, PAD)
        return Math.abs(stage.t - STATION) < 0.4
      },
      place: (el, x, y) => {
        el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) translate(-50%,-50%)`
      },
    })
  }, [i])
  return (
    <button
      ref={ref} type="button" className="card" data-cursor="pick" disabled={gone} aria-pressed={picked}
      data-picked={picked || undefined} data-wrong={wrong || undefined} data-gone={gone || undefined}
      onPointerDown={(e) => { if (e.button === 0) onPick(i) }}
      // Keyboard and assistive tech arrive as clicks with no pointer detail.
      onClick={(e) => { if (e.detail === 0) onPick(i) }}
    >
      <span>{name}</span>
    </button>
  )
}

export function Play() {
  const [game, setGame] = useState<Game>(newGame)
  const [wrong, setWrong] = useState<readonly number[]>([])
  const [paused, setPaused] = useState(false)
  const [best, setBest] = useState(() => load<number>('best', 0))
  const [record, setRecord] = useState(false)
  const g = useRef(game)
  const clock = useRef<HTMLSpanElement>(null)
  const run = useRef<HTMLElement>(null)
  const title = useRef<HTMLDivElement>(null)
  const last = useRef(0)
  const hold = useRef(0)
  const beep = useRef(0)
  const top = useRef(best)
  const here = useApp((s) => s.section === 'play')
  const covered = useApp((s) => Boolean(s.project || s.prompt || s.keepsake))
  useRise(title)

  const update = (next: Game) => {
    g.current = next
    setGame(next)
  }

  /** The round is over, whether the clock ran out or a wrong pair used up what was left. */
  const finish = useCallback((score: number) => {
    audio.close()
    ripple(0, 0, 1.4, 30, 22)
    if (score <= top.current) return
    top.current = score
    setBest(score)
    save('best', score)
    setRecord(true)
  }, [])

  const spread = useCallback((n: number, seed: number) => {
    layout(n, seed).forEach(([x, y], i) => {
      const b = bodies[i]
      b.tx = x
      b.ty = y
      b.mergeAt = 0
    })
  }, [])

  const begin = () => {
    audio.open()
    const next = start(site.game.seconds)
    spread(next.cards.length, Math.floor(Math.random() * 1e6))
    hold.current = 0
    beep.current = 0
    last.current = performance.now()
    setPaused(false)
    setWrong([])
    setRecord(false)
    update(next)
  }

  const choose = useCallback((i: number) => {
    const now = performance.now()
    if (now < hold.current) return
    const before = g.current
    const { game: next, outcome, pair } = pick(before, i)
    if (outcome === 'none') return
    if (outcome === 'picked' || outcome === 'dropped') audio.click()
    if (outcome === 'wrong') {
      audio.wrong()
      setWrong(pair!)
      window.setTimeout(() => setWrong([]), 420)
    }
    if (outcome === 'merged' || outcome === 'cleared') {
      audio.merge(before.combo)
      const [a, b] = pair!.map((k) => bodies[k])
      const x = (a.x + b.x) / 2
      const y = (a.y + b.y) / 2
      window.setTimeout(() => ripple(x, y, 0.8, 12, 18), 240)
      for (const m of [a, b]) {
        m.tx = x
        m.ty = y
        m.mergeAt = now
      }
      if (outcome === 'cleared') {
        // Let the last pair meet before the next wave spreads out.
        hold.current = now + 520
        const wait = { ...before, cards: before.cards.map((c) => (pair!.includes(c.id) ? { ...c, gone: true } : c)), picked: null, combo: next.combo, merged: next.merged, score: next.score }
        update(wait)
        window.setTimeout(() => {
          if (g.current.phase !== 'playing') return
          audio.discover()
          spread(next.cards.length, next.wave * 97 + next.merged)
          update({ ...next, left: g.current.left })
        }, 520)
        return
      }
    }
    update(next)
    if (next.phase === 'over') finish(next.score)
  }, [spread, finish])

  // Leaving the section, or opening something on top, stops the clock.
  useEffect(() => {
    if ((!here || covered) && g.current.phase === 'playing') setPaused(true)
  }, [here, covered])

  useEffect(() => {
    if (game.phase !== 'playing') return
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !covered) setPaused((p) => !p)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [game.phase, covered])

  useTicker((time, dt) => {
    if (Math.abs(stage.t - STATION) > 1.1) return
    const now = performance.now()
    const ms = Math.min(now - last.current, 250)
    last.current = now
    const cur = g.current
    const playing = cur.phase === 'playing'
    stage.panel = damp(stage.panel, playing && !paused ? 0 : 1, 4, dt)

    if (playing && !paused) {
      const next = tick(cur, ms)
      g.current = next
      const s = Math.ceil(next.left / 1000)
      if (s <= 5 && s > 0 && s !== beep.current) {
        beep.current = s
        audio.countdown(s === 1)
      }
      if (next.phase === 'over') {
        setGame(next)
        finish(next.score)
      }
    }
    if (clock.current) {
      const text = String(Math.ceil(g.current.left / 1000))
      if (clock.current.textContent !== text) clock.current.textContent = text
      run.current?.style.setProperty('--left', (g.current.left / (site.game.seconds * 1000)).toFixed(4))
    }

    const { vw, vh, tall } = drive.field.spec
    bodies.forEach((b, i) => {
      const node = stage.nodes[i]
      const card = cur.cards[i]
      let up = 0
      if (playing) {
        const merging = b.mergeAt > 0
        const live = !!card && !card.gone
        up = live ? (cur.picked === i ? 1.7 : 1) : merging && now - b.mergeAt < 420 ? 1.7 : 0
        const drift = reducedMotion || merging ? 0 : 1
        const speed = merging ? 10 : 3.6
        b.x = damp(b.x, b.tx + Math.sin(time * 0.6 + b.phase) * 0.14 * drift, speed, dt)
        b.y = damp(b.y, b.ty + Math.cos(time * 0.5 + b.phase * 1.3) * 0.11 * drift, speed, dt)
      } else {
        // Before and after a round the pads circle the title in pairs.
        const a = (i / bodies.length) * Math.PI * 2 + (reducedMotion ? 0 : time * 0.07)
        const close = 0.5 + 0.5 * Math.sin((reducedMotion ? 1 : time * 0.8) + Math.floor(i / 2))
        const off = (i % 2 ? 1 : -1) * close * 0.09
        b.x = damp(b.x, Math.cos(a + off) * vw * (tall ? 0.42 : 0.4), 2.4, dt)
        b.y = damp(b.y, Math.sin(a + off) * vh * 0.37, 2.4, dt)
        up = close < 0.12 ? 1.8 : 1
        node.half = tall ? [1.1, 0.5] : [1.7, 0.6]
      }
      b.up = damp(b.up, up, 12, dt)
      node.w = b.up
      node.pos.x = b.x
      node.pos.y = b.y
    })
  }, [paused, finish])

  const { phase } = game
  const pace = handPace(game.merged, site.game.seconds, JOB)
  return (
    <section id="play" data-station="play" className="relative h-[185svh]" aria-labelledby="play-title">
      <div className="stick">
        {phase === 'playing' && (
          <>
            <h2 id="play-title" className="sr-only">Merge the duplicates</h2>
            <div className="hud">
              <div className="clock">
                <i ref={run} aria-hidden="true" />
                <span><span ref={clock}>{site.game.seconds}</span><span className="sr-only"> seconds left</span></span>
              </div>
              <p><b>{game.merged}</b> merged</p>
              <p><b>{plain.format(game.score)}</b> points</p>
              <p className="combo" data-on={game.combo > 1 || undefined}>{game.combo > 1 ? `${game.combo} in a row` : ''}</p>
              <button type="button" className="chip" data-cursor="link" onClick={() => setPaused(!paused)}>{paused ? 'Resume' : 'Pause'}</button>
            </div>
            <div className="field" inert={paused} data-paused={paused || undefined}>
              {game.cards.map((c) => (
                <Card key={`${game.wave}-${c.id}`} i={c.id} name={c.name} gone={c.gone} picked={game.picked === c.id} wrong={wrong.includes(c.id)} onPick={choose} />
              ))}
            </div>
            <p className="sr-only" role="status">{game.merged} merged</p>
            {paused && (
              <div className="play-panel">
                <p className="display h-lg">Paused</p>
                <div className="mt-5 flex flex-wrap justify-center gap-3">
                  <Action onClick={() => { last.current = performance.now(); setPaused(false) }}>Resume</Action>
                  <Action quiet onClick={() => { audio.click(); setPaused(false); update(newGame()) }}>End game</Action>
                </div>
              </div>
            )}
          </>
        )}
        {phase === 'idle' && (
          <div className="play-panel" ref={title}>
            <Headline id="play-title" text="Merge the duplicates" className="h-xl" />
            <p data-rise className="body mx-auto mt-5 max-w-[46ch]">
              Every messy list has them. Some of these companies were typed in twice. Pick both spellings to merge them. A wrong pair costs {PENALTY_MS / 1000} seconds.
            </p>
            <div data-rise className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <Action onClick={begin}>Play for {site.game.seconds} seconds</Action>
              {best > 0 && <span className="body">Your best is {plain.format(best)}</span>}
            </div>
          </div>
        )}
        {phase === 'over' && (
          <div className="play-panel" role="status">
            <h2 id="play-title" className="display h-xl">{game.merged === 0 ? 'No merges yet' : `${game.merged} ${game.merged === 1 ? 'pair' : 'pairs'} merged`}</h2>
            <p className="body mx-auto mt-5 max-w-[46ch]">
              {plain.format(game.score)} points{record ? ', your new best' : best > 0 ? `. Your best is ${plain.format(best)}` : ''}.{' '}
              {pace ? `At that pace, cleaning a list of ${plain.format(JOB)} would take you about ${pace}, with no breaks.` : 'Look for the same name with different spacing, spelling or endings.'}
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <Action onClick={begin}>Play again</Action>
              <Action quiet href={REPO}>See RoadRacerJS, a game I built</Action>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
