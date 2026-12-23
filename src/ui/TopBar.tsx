import { useRef } from 'react'
import { audio, useAudio } from '@/audio/engine'
import { OUTLIERS, setHeat } from '@/lib/actions'
import { scrollTo, useTicker } from '@/lib/motion'
import { setState, useApp } from '@/lib/store'

function SoundControl() {
  const { on, volume } = useAudio()
  const bars = useRef<HTMLSpanElement>(null)
  useTicker((time) => {
    const el = bars.current
    if (!el) return
    const l = on ? audio.level() : 0
    for (let i = 0; i < el.children.length; i++) {
      const h = on ? 0.25 + Math.min(0.75, l * (0.7 + 0.5 * Math.sin(time * 5 + i * 1.9))) : 0.2
      ;(el.children[i] as HTMLElement).style.transform = `scaleY(${h.toFixed(2)})`
    }
  }, [on])
  return (
    <div className="sound" data-on={on || undefined}>
      <button type="button" className="chip" aria-pressed={on} aria-label={on ? 'Turn sound off' : 'Turn sound on'} data-cursor="link" onClick={() => audio.toggle()}>
        <span ref={bars} className="bars" aria-hidden="true"><i /><i /><i /><i /></span>
        <span>{on ? 'Sound on' : 'Sound off'}</span>
      </button>
      <input
        type="range" id="volume" min="0" max="1" step="0.01" value={volume} aria-label="Volume"
        tabIndex={on ? 0 : -1} data-cursor="link"
        style={{ '--v': `${volume * 100}%` } as React.CSSProperties}
        onChange={(e) => audio.setVolume(Number(e.target.value))}
      />
    </div>
  )
}

export function TopBar() {
  const found = useApp((s) => s.outliers.length)
  const heat = useApp((s) => s.heat)
  const home = useApp((s) => s.section === 'home')
  const all = found === OUTLIERS.length
  return (
    <header className="topbar" data-home={home || undefined}>
      <a href="#home" className="brand" data-cursor="link" tabIndex={home ? -1 : 0} aria-hidden={home || undefined} onClick={(e) => { e.preventDefault(); scrollTo(0) }}>
        Varun Solanki
      </a>
      <div className="flex items-center gap-2">
        {found > 0 && !all && (
          <span className="chip" title="Outliers found">
            <i className="odd" aria-hidden="true" /> {found} of {OUTLIERS.length}<span className="sr-only"> outliers found</span>
          </span>
        )}
        {all && (
          <button type="button" className="chip chip-heat" aria-pressed={heat} data-cursor="link" onClick={() => { audio.click(); setHeat(!heat) }}>
            <i className="odd" aria-hidden="true" /> Heat vision
          </button>
        )}
        <button type="button" className="chip max-sm:hidden" data-cursor="link" onClick={() => { audio.click(); setState({ prompt: true }) }}>
          Query me <kbd>/</kbd>
        </button>
        <SoundControl />
      </div>
    </header>
  )
}
