import { useEffect } from 'react'
import { audio } from '@/audio/engine'
import { writeOnField } from '@/lib/actions'
import { getState, setState } from '@/lib/store'

const LONGEST = 18
/** Pause for this long and the bars go back to what they were. */
const REST = 2800

/** Type anywhere on the page and the bars write it. Also opens the SQL console. */
export function useTyping() {
  useEffect(() => {
    let typed = ''
    let timer = 0
    const clear = () => {
      typed = ''
      window.clearTimeout(timer)
      writeOnField('')
    }
    const show = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(clear, REST)
      // One letter is probably a slip. Two is a word.
      if (typed.trim().length > 1) writeOnField(typed.trim(), true, REST)
    }
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (e.metaKey || e.ctrlKey || e.altKey || t.closest?.('input, textarea, [contenteditable]')) return
      const s = getState()
      if (s.gate !== 'open' || s.project || s.prompt || s.keepsake) return
      if (e.key === '/' && !typed) {
        e.preventDefault()
        setState({ prompt: true })
        return
      }
      if (e.key === 'Escape' && typed) return clear()
      if (e.key === 'Backspace' && typed) {
        typed = typed.slice(0, -1)
        return typed.trim().length > 1 ? show() : clear()
      }
      // Space scrolls the page and presses buttons, unless you are mid-sentence.
      if (e.key === ' ' && (!typed || t.closest?.('button, a'))) return
      if (e.key.length !== 1) return
      if (e.key === ' ') e.preventDefault()
      typed = (typed + e.key).slice(-LONGEST)
      audio.key()
      show()
    }
    window.addEventListener('keydown', key)
    console.log(
      '%cselect * from varun;',
      'font: 600 15px ui-monospace, monospace; color: #ff5a2e',
      '\nYou read consoles, so you will like this: press / on the page to query it.',
    )
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('keydown', key)
    }
  }, [])
}
