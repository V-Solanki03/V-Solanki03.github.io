/** One step of quality: how sharp the picture is, and how finely each bar is modelled (2, 1 or 0). */
export type Level = { dpr: number; detail: number }

export function levelsFor(dpr: number, detail: number): Level[] {
  const all = [
    { dpr, detail },
    { dpr: Math.max(1, dpr * 0.8), detail: Math.max(0, detail - 1) },
    { dpr: Math.max(0.85, dpr * 0.64), detail: 0 },
    { dpr: 0.7, detail: 0 },
  ]
  return all.filter((l, i) => i === 0 || l.dpr < all[i - 1].dpr || l.detail < all[i - 1].detail)
}

const SMOOTH = 1 / 42
const CRAWLING = 1 / 12

/**
 * Watches the frame rate and steps the quality down when a machine cannot keep
 * up. If that does not make frames any faster, the screen itself is capped: a
 * phone saving power runs at 30. Then full quality comes back and stays.
 */
export class Pace {
  at = 0
  private sum = 0
  private n = 0
  private before = 0
  private done = false

  constructor(readonly levels: Level[]) {}

  /** Call once a frame. Says whether the level changed, or that 3D is too much here. */
  frame(dt: number): 'same' | 'changed' | 'too slow' {
    if (this.done) return 'same'
    // Cap long frames instead of skipping them, or a very slow machine never counts as slow.
    this.sum += Math.min(dt, 0.4)
    this.n++
    if (this.n < 70 && this.sum < 3) return 'same'
    const avg = this.sum / this.n
    this.sum = this.n = 0
    if (avg <= SMOOTH) return 'same'
    const last = this.levels.length - 1
    if (this.at < last) {
      if (this.at === 0) this.before = avg
      this.at = avg > CRAWLING ? last : this.at + 1
      return 'changed'
    }
    if (avg > CRAWLING) return 'too slow'
    if (avg < this.before * 0.9) return 'same'
    this.done = true
    this.at = 0
    return last > 0 ? 'changed' : 'same'
  }
}
