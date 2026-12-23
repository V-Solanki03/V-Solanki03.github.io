import { useEffect, useRef, useState, type FormEvent } from 'react'
import { audio } from '@/audio/engine'
import { reducedMotion } from '@/lib/device'
import { gsap } from '@/lib/motion'
import { setState, useApp } from '@/lib/store'
import { examples, run, tables, type Result } from '@/query/sql'
import { Action } from './Action'
import { Modal } from './Modal'

type Entry = { id: number; src: string; result: Result; ms: number }

function Table({ result }: { result: Exclude<Result, { error: string }> }) {
  if (!result.rows.length) return <p className="query-empty">No rows match.</p>
  return (
    <div className="query-scroll" tabIndex={0} role="region" aria-label="Query result">
      <table>
        <thead><tr>{result.columns.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead>
        <tbody>
          {result.rows.map((r, i) => (
            <tr key={i}>
              {result.columns.map((c) => {
                const v = r[c]
                const link = typeof v === 'string' && v.startsWith('https://')
                return <td key={c} data-num={typeof v === 'number' || undefined}>{link ? <a href={v} target="_blank" rel="noreferrer">{v.replace('https://', '')}</a> : v}</td>
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Console() {
  const [src, setSrc] = useState<string>(examples[0])
  const [log, setLog] = useState<Entry[]>([])
  const out = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const past = useRef(-1)

  useEffect(() => {
    if (reducedMotion || !panel.current) return
    const t = gsap.fromTo(panel.current, { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: 0.45, ease: 'power3.out', clearProps: 'transform' })
    return () => void t.kill()
  }, [])
  useEffect(() => {
    out.current?.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' })
  }, [log])

  const close = () => {
    audio.close()
    setState({ prompt: false })
  }
  const go = (q: string) => {
    if (!q.trim()) return
    const t0 = performance.now()
    const result = run(q)
    if ('error' in result) audio.wrong()
    else audio.merge(1)
    past.current = -1
    setLog((l) => [{ id: Date.now(), src: q.trim(), result, ms: performance.now() - t0 }, ...l].slice(0, 12))
  }
  return (
    <Modal label="Query me in SQL" onClose={close} className="query" initial="#query-input">
      <div className="query-panel" ref={panel}>
        <div className="query-head">
          <h2 className="display h-md">Query me</h2>
          <button type="button" className="close" aria-label="Close" data-cursor="link" onClick={close}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" /></svg>
          </button>
        </div>
        <p className="query-help">This portfolio is also a database. Tables: {Object.keys(tables).join(', ')}.</p>
        <form onSubmit={(e: FormEvent) => { e.preventDefault(); go(src) }}>
          <label htmlFor="query-input" className="sr-only">SQL query</label>
          <input
            id="query-input" value={src} spellCheck={false} autoComplete="off" autoCapitalize="off"
            onChange={(e) => { audio.key(); setSrc(e.target.value) }}
            onFocus={(e) => e.target.select()}
            onKeyDown={(e) => {
              if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return
              e.preventDefault()
              const n = Math.max(-1, Math.min(log.length - 1, past.current + (e.key === 'ArrowUp' ? 1 : -1)))
              past.current = n
              if (n >= 0) setSrc(log[n].src)
            }}
          />
          <Action type="submit">Run</Action>
        </form>
        <div className="query-examples" role="group" aria-label="Example queries">
          {examples.map((q) => (
            <button key={q} type="button" data-cursor="link" onClick={() => { setSrc(q); go(q) }}>{q}</button>
          ))}
        </div>
        <div className="query-out" ref={out} aria-live="polite">
          {log.map((e) => (
            <div key={e.id} className="query-entry">
              <code>{e.src}</code>
              {'error' in e.result ? <p className="query-error">{e.result.error}</p> : (
                <>
                  <Table result={e.result} />
                  <p className="query-meta">{e.result.rows.length} {e.result.rows.length === 1 ? 'row' : 'rows'} in {e.ms.toFixed(1)} ms</p>
                </>
              )}
            </div>
          ))}
        </div>
      </div>
    </Modal>
  )
}

export function QueryPrompt() {
  const open = useApp((s) => s.prompt)
  return open ? <Console /> : null
}
