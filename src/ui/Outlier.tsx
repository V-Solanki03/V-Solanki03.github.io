import type { CSSProperties } from 'react'
import { findOutlier } from '@/lib/actions'
import { useApp } from '@/lib/store'

type Spot = [left: string, top: string]

/** One of five loose bars in a colour that appears nowhere else on the scale. `tall` is its place on portrait screens. */
export function Outlier({ id, at, tall = at }: { id: string; at: Spot; tall?: Spot }) {
  const found = useApp((s) => s.outliers.includes(id))
  const style = { '--x': at[0], '--y': at[1], '--tall-x': tall[0], '--tall-y': tall[1] } as CSSProperties
  return (
    <button type="button" className="outlier" style={style} data-found={found || undefined} data-cursor="find" aria-label={found ? 'Outlier, found' : 'A bar that does not fit'} onClick={() => findOutlier(id)}>
      <i />
    </button>
  )
}
