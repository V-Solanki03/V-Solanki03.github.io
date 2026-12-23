import { useEffect, useRef } from 'react'
import { galleryRow, rampAt, rooms } from '@/scene/rooms'
import { thumb } from '@/scene/shapes'

/** Draws a project's shape in the middle of a canvas, as n by n bars seen from the front. */
export function drawTile(canvas: HTMLCanvasElement, id: string, index: number, n: number) {
  const g = canvas.getContext('2d')
  if (!g) return
  const { width, height } = canvas
  const px = Math.min(width, height) / n
  const z = thumb(id, n)
  const room = rooms[galleryRow(index)]
  g.clearRect(0, 0, width, height)
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const h = z[(n - 1 - r) * n + c]
      if (h <= 0) continue
      g.fillStyle = `rgb(${rampAt(room, 0.24 + h * 0.76).map(Math.round).join(',')})`
      g.beginPath()
      g.roundRect((width - n * px) / 2 + (c + 0.07) * px, (r + 0.07) * px, px * 0.86, px * 0.86, px * 0.23)
      g.fill()
    }
  }
}

/** A project's shape on a tiny field, in its own colour. */
export function Tile({ id, index }: { id: string; index: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    if (ref.current) drawTile(ref.current, id, index, 17)
  }, [id, index])
  return <canvas ref={ref} width={102} height={102} aria-hidden="true" />
}
