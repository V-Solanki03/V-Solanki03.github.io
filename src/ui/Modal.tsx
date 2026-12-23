import { useEffect, useRef, type ReactNode } from 'react'
import { lockScroll } from '@/lib/motion'

/**
 * A dialog that stays below the custom cursor (native modal dialogs cannot).
 * Traps focus, closes on Escape, and hands focus back when it goes.
 */
export function Modal({ label, onClose, className = '', children, initial }: { label: string; onClose: () => void; className?: string; children: ReactNode; initial?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const close = useRef(onClose)
  close.current = onClose
  useEffect(() => {
    const el = ref.current!
    const before = document.activeElement as HTMLElement | null
    const site = document.getElementById('site')
    site?.setAttribute('inert', '')
    lockScroll(true)
    ;(initial ? el.querySelector<HTMLElement>(initial) : el)?.focus({ preventScroll: true })
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        close.current()
      }
      if (e.key !== 'Tab') return
      const items = [...el.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input, textarea, [tabindex="0"]')].filter((n) => n.offsetParent !== null)
      if (!items.length) return
      const first = items[0]
      const last = items[items.length - 1]
      if (e.shiftKey && (document.activeElement === first || document.activeElement === el)) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', key, true)
    return () => {
      document.removeEventListener('keydown', key, true)
      site?.removeAttribute('inert')
      lockScroll(false)
      before?.focus?.({ preventScroll: true })
    }
  }, [initial])
  return (
    <div ref={ref} className={`modal ${className}`} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1} data-lenis-prevent>
      {children}
    </div>
  )
}
