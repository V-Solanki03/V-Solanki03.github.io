import type { ElementType } from 'react'

/** Splits a heading into letters, so they can grow up one by one. Read aloud as one line. */
export function Headline({ as: Tag = 'h2', text, className = '', id }: { as?: ElementType; text: string; className?: string; id?: string }) {
  return (
    <Tag id={id} className={`display ${className}`} aria-label={text} data-letters>
      {text.split(' ').map((word, i) => (
        <span key={i} aria-hidden="true">
          <span className="word">
            {[...word].map((c, k) => (
              <span className="ch" key={k}>{c}</span>
            ))}
          </span>{' '}
        </span>
      ))}
    </Tag>
  )
}
