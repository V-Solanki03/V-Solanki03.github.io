import { clamp } from '@/lib/math'

/**
 * The field: a grid of bars on springs. No drawing and no page in here, so
 * it can be tested, and so the 3D scene and the 2D one share it.
 *
 * Each bar chases its goal height. Bars also pull on their neighbours, so a
 * push in one place travels outwards as a ripple.
 */
export type Spec = {
  cols: number
  rows: number
  /** Distance between bars, in world units. */
  pitch: number
  /** Size of the whole field. */
  w: number
  h: number
  /** The part of it you see from the front. */
  vw: number
  vh: number
  /** Taller than wide, such as a phone. */
  tall: boolean
}

/** Chooses a grid for a screen shape and a budget of bars. */
export function specFor(aspect: number, budget: number): Spec {
  const a = clamp(aspect, 0.36, 3.4)
  const vw = a >= 1 ? 18 * a : 18 * Math.pow(a, 0.42)
  const vh = vw / a
  // Wider than the view, so tilting the camera does not find the edge.
  const w0 = vw * 1.26
  const h0 = vh * 1.36
  const pitch = Math.sqrt((w0 * h0) / budget)
  const cols = Math.round(w0 / pitch)
  const rows = Math.round(h0 / pitch)
  return { cols, rows, pitch, w: cols * pitch, h: rows * pitch, vw, vh, tall: a < 1 }
}

const STIFF = 88
const DAMP = 7.4
const WAVE = 1300
const SHADOW_STEPS = 11

export class Field {
  readonly n: number
  /** Height, speed, goal height. */
  readonly z: Float32Array
  readonly v: Float32Array
  readonly goal: Float32Array
  /** Colour room each bar is in, as a row of the palette, and where it is heading. */
  readonly room: Float32Array
  readonly roomGoal: Float32Array
  /** Below this height a point is in shadow. */
  readonly shade: Float32Array
  /** Average height nearby, for the soft darkness between bars. */
  readonly around: Float32Array
  private readonly off: Float32Array
  private readonly tmp: Float32Array

  constructor(readonly spec: Spec) {
    const n = (this.n = spec.cols * spec.rows)
    const make = () => new Float32Array(n)
    this.z = make()
    this.v = make()
    this.goal = make()
    this.room = make()
    this.roomGoal = make()
    this.shade = make()
    this.around = make()
    this.off = make()
    this.tmp = make()
  }

  x(i: number) {
    return ((i % this.spec.cols) + 0.5) * this.spec.pitch - this.spec.w / 2
  }
  y(i: number) {
    return (Math.floor(i / this.spec.cols) + 0.5) * this.spec.pitch - this.spec.h / 2
  }

  /** Jumps straight to the goal, with no movement. */
  settle() {
    this.z.set(this.goal)
    this.v.fill(0)
    this.room.set(this.roomGoal)
  }

  step(dt: number) {
    const { cols, rows } = this.spec
    const { z, v, goal, off, n } = this
    // Small fixed steps keep the springs stable when frames are slow.
    const runs = clamp(Math.ceil(dt * 80), 1, 4)
    const q = Math.min(dt, 0.05) / runs
    const drag = Math.exp(-DAMP * q)
    for (let s = 0; s < runs; s++) {
      for (let i = 0; i < n; i++) off[i] = z[i] - goal[i]
      for (let r = 0; r < rows; r++) {
        const row = r * cols
        const edge = r === 0 || r === rows - 1
        for (let c = 0; c < cols; c++) {
          const i = row + c
          const d = off[i]
          let pull = -STIFF * d
          if (!edge && c > 0 && c < cols - 1) pull += WAVE * (off[i - 1] + off[i + 1] + off[i - cols] + off[i + cols] - 4 * d)
          v[i] = (v[i] + pull * q) * drag
        }
      }
      for (let i = 0; i < n; i++) {
        const next = z[i] + v[i] * q
        z[i] = next < -0.42 ? -0.42 : next > 9 ? 9 : next
      }
    }
    const ease = 1 - Math.exp(-9 * dt)
    for (let i = 0; i < n; i++) {
      const d = this.roomGoal[i] - this.room[i]
      // A long jump would flash through every room between, so those switch at once.
      this.room[i] += d > 1.01 || d < -1.01 ? d : d * ease
    }
  }

  /**
   * Finds what stands between each bar and the light. (lx, ly) points towards
   * the light across the field, and `rise` is how fast its rays climb.
   */
  light(lx: number, ly: number, rise: number) {
    const { cols, rows, pitch } = this.spec
    const { z, shade, around, tmp } = this
    shade.fill(-9)
    const len = Math.hypot(lx, ly) || 1
    for (let s = 1; s <= SHADOW_STEPS; s++) {
      const reach = 0.7 + s * 1.15 + s * s * 0.05
      const dx = Math.round((lx / len) * reach)
      const dy = Math.round((ly / len) * reach)
      if (!dx && !dy) continue
      const drop = Math.hypot(dx, dy) * pitch * rise
      const c0 = Math.max(0, -dx)
      const c1 = Math.min(cols, cols - dx)
      const r0 = Math.max(0, -dy)
      const r1 = Math.min(rows, rows - dy)
      const jump = dy * cols + dx
      for (let r = r0; r < r1; r++) {
        for (let i = r * cols + c0, end = r * cols + c1; i < end; i++) {
          const h = z[i + jump] - drop
          if (h > shade[i]) shade[i] = h
        }
      }
    }
    // Two box blurs, one each way, with a running sum.
    const R = 3
    const span = R * 2 + 1
    for (let r = 0; r < rows; r++) {
      const row = r * cols
      let sum = 0
      for (let k = -R; k <= R; k++) sum += z[row + clamp(k, 0, cols - 1)]
      for (let c = 0; c < cols; c++) {
        tmp[row + c] = sum / span
        sum += z[row + Math.min(cols - 1, c + R + 1)] - z[row + Math.max(0, c - R)]
      }
    }
    for (let c = 0; c < cols; c++) {
      let sum = 0
      for (let k = -R; k <= R; k++) sum += tmp[clamp(k, 0, rows - 1) * cols + c]
      for (let r = 0; r < rows; r++) {
        around[r * cols + c] = sum / span
        sum += tmp[Math.min(rows - 1, r + R + 1) * cols + c] - tmp[Math.max(0, r - R) * cols + c]
      }
    }
  }

  /** Copies everything a renderer needs into one picture, four numbers a bar. */
  pack(out: Float32Array) {
    const { z, room, shade, around, n } = this
    for (let i = 0, k = 0; i < n; i++, k += 4) {
      out[k] = z[i]
      out[k + 1] = room[i]
      out[k + 2] = shade[i]
      out[k + 3] = around[i]
    }
  }
}
