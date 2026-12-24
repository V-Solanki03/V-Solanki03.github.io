import { audio } from '@/audio/engine'
import { reducedMotion, tier } from '@/lib/device'
import { clamp, damp, lerp, seeded, smooth } from '@/lib/math'
import { shots, seatFor, view, wordRoom } from './director'
import { Field, specFor, type Spec } from './field'
import { galleryRow, rowOf } from './rooms'
import { shapes, writeShape, type Shape } from './shapes'
import { stage } from './stage'

/**
 * Tells the bars where to go. Reads the stage (scroll, pointer, game, typed
 * words), picks a goal height and a colour room for every bar, and lets the
 * field's springs do the rest. Used by the 3D scene and the 2D one.
 */
const BUDGET = { high: 24000, medium: 15000, low: 11000, off: 9600 }[tier]
/** Shortest time between two notes of a sweep, in milliseconds. */
const GAP = 50

/** One station's current shape, including a change that is still rippling through it. */
class Layer {
  key = ''
  /** What each bar is doing now, and the shape it is changing to. */
  now: Float32Array
  next: Float32Array | null = null
  out: Float32Array
  room: Float32Array
  nextRoom = 0
  radius = 0
  from: [number, number] = [0, 0]

  constructor(readonly id: string, readonly shape: Shape, readonly f: Spec, readonly seat: { x: number; y: number }) {
    this.key = shape.key?.() ?? ''
    this.now = shape.still(f, this.key).slice()
    this.out = this.now.slice()
    this.nextRoom = this.rowFor(this.key)
    this.room = new Float32Array(this.now.length).fill(this.nextRoom)
  }
  private rowFor(key: string) {
    return this.id === 'projects' ? galleryRow(Number(key)) : rowOf(this.id)
  }

  update(dt: number, time: number, visible: boolean) {
    const key = this.shape.key?.() ?? ''
    const { f } = this
    if (key !== this.key) {
      this.key = key
      this.next = this.shape.still(f, key)
      this.nextRoom = this.rowFor(key)
      this.radius = 0
      this.from = [this.seat.x, this.seat.y]
      if (!visible || reducedMotion) this.radius = 1e6
    }
    if (this.next) {
      const { now, next, room } = this
      const before = this.radius
      this.radius += dt * (10 + this.radius * 3.4)
      const r2 = this.radius * this.radius
      const b2 = before >= 1e6 ? -1 : before * before
      for (let r = 0, i = 0; r < f.rows; r++) {
        const dy = (r + 0.5) * f.pitch - f.h / 2 - this.from[1]
        for (let c = 0; c < f.cols; c++, i++) {
          const dx = (c + 0.5) * f.pitch - f.w / 2 - this.from[0]
          const d = dx * dx + dy * dy
          if (d < r2 && d >= b2) {
            now[i] = next[i]
            room[i] = this.nextRoom
          }
        }
      }
      if (this.radius > f.w + f.h) this.next = null
    }
    if (this.shape.live) {
      this.out.set(this.now)
      this.shape.live(this.out, f, reducedMotion ? 2 : time, this.now)
    } else this.out = this.now
  }
}

class Drive {
  field = new Field(specFor(typeof innerWidth === 'number' ? innerWidth / Math.max(1, innerHeight) : 1.6, BUDGET))
  private layers = new Map<string, Layer>()
  /** When each bar changes over while scrolling between two sections: 0 first, 1 last. */
  private order = new Float32Array(0)
  private word: { text: string; z: Float32Array } | null = null
  private note = -1
  private noteAt = 0
  private soon = 0

  constructor() {
    this.reset(this.field.spec)
  }

  /**
   * Rebuilds the grid if the screen changed shape. Returns true if it did.
   * Small changes are ignored: phones hide and show their address bar all the time.
   */
  fit(aspect: number) {
    const want = specFor(aspect, BUDGET)
    const have = this.field.spec
    if (Math.abs(want.vw / want.vh / (have.vw / have.vh) - 1) < 0.1) return false
    this.reset(want)
    return true
  }

  /** Throws away drawn shapes, for example once the display font has loaded. */
  refresh() {
    this.reset(this.field.spec)
  }

  private reset(spec: Spec) {
    this.field = new Field(spec)
    this.layers.clear()
    this.word = null
    const { cols, rows } = spec
    const r = seeded(11)
    this.order = new Float32Array(cols * rows)
    for (let y = 0, i = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++, i++) {
        const sway = Math.sin((x / cols) * 5.2) * 0.05 + Math.sin((x / cols) * 13 + 1) * 0.022
        this.order[i] = y / rows + sway + (r() - 0.5) * 0.035
      }
    }
    this.compose(0, 0)
    this.field.settle()
  }

  private layer(id: string, index: number) {
    let l = this.layers.get(id)
    if (!l) this.layers.set(id, (l = new Layer(id, shapes[id], this.field.spec, seatFor(index, this.field.spec))))
    return l
  }

  update(dt: number, time: number) {
    this.compose(dt, time)
    if (reducedMotion) this.field.settle()
    else this.field.step(dt)
    this.field.light(view.sun.x, view.sun.y, view.sun.z / Math.hypot(view.sun.x, view.sun.y))
    stage.heat = damp(stage.heat, stage.heatTarget, 3, dt)
  }

  private compose(dt: number, time: number) {
    const { field, order } = this
    const { goal, roomGoal, n } = field
    const i = clamp(Math.floor(stage.t), 0, shots.length - 1)
    const m = stage.t - i
    const a = this.layer(shots[i].id, i)
    a.update(dt, time, true)

    if (m > 0.001 && i + 1 < shots.length) {
      // A crest rolls up the field and leaves the next shape behind it.
      const b = this.layer(shots[i + 1].id, i + 1)
      b.update(dt, time, true)
      const front = lerp(-0.2, 1.2, smooth(0.08, 0.92, m))
      const crest = 1.25 * Math.sin(m * Math.PI) * (1 - view.curl * 0.5)
      for (let k = 0; k < n; k++) {
        const d = order[k] - front
        const passed = d < 0
        let h = passed ? b.out[k] : a.out[k]
        if (d > -0.11 && d < 0.11) {
          const s = 1 - (d / 0.11) ** 2
          h += crest * s * s
        }
        goal[k] = h
        roomGoal[k] = passed ? b.room[k] : a.room[k]
      }
    } else {
      goal.set(a.out)
      roomGoal.set(a.room)
    }

    if (stage.reveal < 1 && i === 0) this.opening(dt, time)
    this.write(dt)
    this.touch()
    this.waves(dt)
  }

  /** Before the opening is done: the flat field, and the name spreading out from the pressed bar. */
  private opening(dt: number, time: number) {
    const { goal, roomGoal, spec: f } = this.field
    const g = this.layer('gate', 0)
    g.update(dt, time, true)
    const R = Math.hypot(f.w, f.h) * 0.56
    const reach = stage.reveal * R
    const row = rowOf('gate')
    for (let r = 0, k = 0; r < f.rows; r++) {
      const y = (r + 0.5) * f.pitch - f.h / 2
      for (let c = 0; c < f.cols; c++, k++) {
        const x = (c + 0.5) * f.pitch - f.w / 2
        const d = Math.hypot(x, y) - reach
        if (d > 0) {
          goal[k] = g.out[k]
          roomGoal[k] = row
        }
        if (stage.reveal > 0 && d > -1.6 && d < 1.6) goal[k] += 1.5 * (1 - (d / 1.6) ** 2) * (1 - stage.reveal * 0.6)
      }
    }
  }

  /** Lays typed words over whatever is showing. */
  private write(dt: number) {
    const on = stage.word && performance.now() < stage.wordUntil ? 1 : 0
    if (on && this.word?.text !== stage.word) this.word = { text: stage.word, z: writeShape(this.field.spec, stage.word) }
    stage.wordOn = reducedMotion ? on : clamp(stage.wordOn + (on ? dt * 1.9 : -dt * 1.5))
    if (!on && stage.wordOn <= 0) {
      stage.word = ''
      return
    }
    if (!this.word || stage.wordOn <= 0) return
    const { goal, roomGoal, spec: f } = this.field
    const { z } = this.word
    const room = wordRoom(stage.t)
    const reach = stage.wordOn * stage.wordOn * Math.hypot(f.w, f.h) * 0.62
    for (let r = 0, k = 0; r < f.rows; r++) {
      const y = (r + 0.5) * f.pitch - f.h / 2
      for (let c = 0; c < f.cols; c++, k++) {
        const x = (c + 0.5) * f.pitch - f.w / 2
        if (Math.hypot(x, y) >= reach) continue
        goal[k] = z[k]
        roomGoal[k] = room
      }
    }
  }

  /** The pointer warms the bars under it. Holding it down presses them in. */
  private touch() {
    const { at, pointer } = stage
    if (at.on < 0.02 || (stage.gate > 0 && stage.gate < 1)) return
    const { goal, spec: f } = this.field
    const [up, size] = view.touch
    const power = (pointer.down ? -2.1 : up) * at.on
    const s = pointer.down ? size * 1.25 : size
    const R = s * 2.1
    const c0 = Math.max(0, Math.floor((at.x - R + f.w / 2) / f.pitch))
    const c1 = Math.min(f.cols, Math.ceil((at.x + R + f.w / 2) / f.pitch))
    const r0 = Math.max(0, Math.floor((at.y - R + f.h / 2) / f.pitch))
    const r1 = Math.min(f.rows, Math.ceil((at.y + R + f.h / 2) / f.pitch))
    for (let r = r0; r < r1; r++) {
      const dy = (r + 0.5) * f.pitch - f.h / 2 - at.y
      for (let c = c0; c < c1; c++) {
        const dx = (c + 0.5) * f.pitch - f.w / 2 - at.x
        const k = r * f.cols + c
        goal[k] = Math.max(-0.4, goal[k] + power * Math.exp(-(dx * dx + dy * dy) / (s * s)))
      }
    }
  }

  private waves(dt: number) {
    const { rings } = stage
    if (!rings.length) return
    const { goal, spec: f } = this.field
    for (let q = rings.length - 1; q >= 0; q--) {
      const w = rings[q]
      w.r += w.speed * dt
      if (w.r > w.reach || reducedMotion) {
        rings.splice(q, 1)
        continue
      }
      const amp = w.power * (1 - w.r / w.reach) * smooth(0, 1.6, w.r + 0.4)
      const wide = 1.25
      const out = w.r + wide
      const r0 = Math.max(0, Math.floor((w.y - out + f.h / 2) / f.pitch))
      const r1 = Math.min(f.rows, Math.ceil((w.y + out + f.h / 2) / f.pitch))
      const c0 = Math.max(0, Math.floor((w.x - out + f.w / 2) / f.pitch))
      const c1 = Math.min(f.cols, Math.ceil((w.x + out + f.w / 2) / f.pitch))
      for (let r = r0; r < r1; r++) {
        const dy = (r + 0.5) * f.pitch - f.h / 2 - w.y
        for (let c = c0; c < c1; c++) {
          const dx = (c + 0.5) * f.pitch - f.w / 2 - w.x
          const d = (Math.sqrt(dx * dx + dy * dy) - w.r) / wide
          if (d > -1 && d < 1) goal[r * f.cols + c] += amp * (1 - d * d) ** 2
        }
      }
    }
  }

  /**
   * With sound on, moving across the field plays it, low notes on the left.
   * The pointer calls this itself (see ui/usePointer): from the frame loop,
   * every note would be as late as the picture is slow.
   */
  play(x: number, y: number, struck = false) {
    if (view.touch[0] < 0.3 || stage.gate < 1 || stage.covered) return
    const f = this.field.spec
    const note = Math.floor(clamp(x / f.vw + 0.5, 0, 0.999) * 15)
    if (note === this.note && !struck) return
    this.note = note
    const k = clamp(Math.floor((y + f.h / 2) / f.pitch), 0, f.rows - 1) * f.cols + clamp(Math.floor((x + f.w / 2) / f.pitch), 0, f.cols - 1)
    const strike = () => {
      this.noteAt = performance.now()
      audio.pluck(note, struck ? 1 : clamp(this.field.z[k] / 2.4, 0.25, 1))
    }
    // A fast sweep skips bars, but always ends on the one where it stops.
    window.clearTimeout(this.soon)
    const wait = this.noteAt + GAP - performance.now()
    if (struck || wait <= 0) strike()
    else this.soon = window.setTimeout(strike, wait)
  }
}

export const drive = new Drive()
