import type { AnchorHTMLAttributes, ButtonHTMLAttributes, PointerEvent, ReactNode } from 'react'
import { audio } from '@/audio/engine'

type Common = { children: ReactNode; quiet?: boolean; className?: string }
type Props = Common & (
  | ({ href: string } & AnchorHTMLAttributes<HTMLAnchorElement>)
  | ({ href?: undefined } & ButtonHTMLAttributes<HTMLButtonElement>)
)

const enter = (e: PointerEvent<HTMLElement>) => {
  if (e.pointerType === 'mouse') audio.hover()
}

/** A key: it stands up from the page, and pressing it pushes it in. */
export function Action({ children, quiet, className = '', ...rest }: Props) {
  const shared = { className: `action ${quiet ? 'action-quiet' : ''} ${className}`, 'data-cursor': 'link', 'data-magnet': true, onPointerEnter: enter }
  if (rest.href !== undefined) {
    const external = /^https?:/.test(rest.href)
    return <a {...rest} {...(external ? { target: '_blank', rel: 'noreferrer' } : {})} {...shared}>{children}</a>
  }
  return <button type="button" {...rest} {...shared}>{children}</button>
}
