import { profile, projects, results, skillGroups } from '@/content'
import { clamp, seeded, smooth } from '@/lib/math'
import type { Spec } from './field'
import { namaste } from './namaste'
import { MAX_NODES, stage, TRACE_H, TRACE_W } from './stage'

/**
 * What the bars become. Every shape is a height map: a height for each bar,
 * drawn on a small canvas or worked out from its position.
 */

/** Where a shape sits, so it stays clear of the text. In world units. */
export type Seat = { x: number; y: number; size: number }
export type SeatId = 'full' | 'side' | 'upper' | 'map'
export function seatOf(id: SeatId, f: Spec): Seat {
  if (id === 'side') return f.tall ? { x: 0, y: f.vh * 0.235, size: Math.min(f.vw * 0.88, f.vh * 0.4) } : { x: f.vw * 0.225, y: f.vh * 0.01, size: Math.min(f.vw * 0.44, f.vh * 0.78) }
  if (id === 'upper') return f.tall ? { x: 0, y: f.vh * 0.17, size: Math.min(f.vw * 0.86, f.vh * 0.42) } : { x: 0, y: f.vh * 0.12, size: Math.min(f.vh * 0.62, f.vw * 0.5) }
  if (id === 'map') return { x: 0, y: f.vh * (f.tall ? 0.19 : 0.18), size: f.vh * (f.tall ? 0.42 : 0.54) }
  return { x: 0, y: 0, size: Math.min(f.vw, f.vh) }
}

type G = CanvasRenderingContext2D
const DISPLAY = '"Anybody Variable", "Arial Black", sans-serif'
let hello: HTMLImageElement | null = null

/** Loads what the drawings need. Shapes drawn before this fall back to system type. */
export async function prepareShapes() {
  const img = new Image()
  img.src = namaste
  await Promise.all([
    document.fonts?.load(`900 40px ${DISPLAY}`, 'VARUN').catch(() => null),
    img.decode().then(() => (hello = img)).catch(() => null),
  ])
}

/** Draws on a canvas the size of the field. Units are world units from the middle, y down. */
function raster(f: Spec, draw: (g: G) => void, crisp = true) {
  const SS = 3
  const c = document.createElement('canvas')
  c.width = f.cols * SS
  c.height = f.rows * SS
  const g = c.getContext('2d', { willReadFrequently: true })
  const out = new Float32Array(f.cols * f.rows)
  if (!g) return out
  g.fillStyle = '#000'
  g.fillRect(0, 0, c.width, c.height)
  const k = SS / f.pitch
  g.setTransform(k, 0, 0, k, c.width / 2, c.height / 2)
  g.lineCap = g.lineJoin = 'round'
  draw(g)
  const px = g.getImageData(0, 0, c.width, c.height).data
  for (let r = 0; r < f.rows; r++) {
    for (let x = 0; x < f.cols; x++) {
      let sum = 0
      let peak = 0
      for (let a = 0; a < SS; a++) {
        for (let b = 0; b < SS; b++) {
          const v = px[((r * SS + a) * c.width + x * SS + b) * 4]
          sum += v
          if (v > peak) peak = v
        }
      }
      // Bars are either in a shape or not. Half-heights along an edge look like mush.
      const mean = sum / (SS * SS)
      out[(f.rows - 1 - r) * f.cols + x] = (crisp ? (mean > peak * 0.45 ? peak : 0) : mean) / 255
    }
  }
  return out
}

/** Sets the height that the next mark is drawn at, 0 to 1. */
const tone = (g: G, v: number) => {
  const s = Math.round(clamp(v) * 255)
  g.fillStyle = g.strokeStyle = `rgb(${s},${s},${s})`
}

/** Stretches a line of text to fill a box exactly. */
function fit(g: G, text: string, x: number, y: number, w: number, h: number, maxStretch = 9) {
  g.save()
  g.font = `900 100px ${DISPLAY}`
  g.textAlign = 'left'
  g.textBaseline = 'alphabetic'
  const m = g.measureText(text)
  const tw = m.actualBoundingBoxLeft + m.actualBoundingBoxRight || 1
  const th = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent || 1
  const sy = h / th
  const sx = Math.min(w / tw, sy * maxStretch)
  g.translate(x - (tw * sx) / 2 + m.actualBoundingBoxLeft * sx, y - h / 2 + m.actualBoundingBoxAscent * sy)
  g.scale(sx, sy)
  g.fillText(text, 0, 0)
  g.restore()
}

/** Text that can be set one sign at a time. Scripts that join their letters are drawn whole. */
const SINGLE = /^[A-Z0-9 .,:;'"&@#%!?+=/()-]+$/

/**
 * Sets a line of text in whole bars. Every letter gets a block of its own with
 * a clear gap beside it, so letters never run together and round ones end
 * level with straight ones.
 */
function letters(g: G, f: Spec, text: string, x: number, y: number, w: number, h: number, maxStretch = 9) {
  if (!SINGLE.test(text)) return fit(g, text, x, y, w, h, maxStretch)
  const snap = (v: number, count: number) => (Math.round(v / f.pitch + count / 2) - count / 2) * f.pitch
  // With few bars to a letter the strokes get thinner, so the holes in it stay open.
  const weight = 100 * Math.round(clamp(7 + (w / f.pitch / text.length - 7) * 0.3, 6, 9))
  g.font = `${weight} 100px ${DISPLAY}`
  g.textAlign = 'left'
  g.textBaseline = 'alphabetic'
  const cap = g.measureText('H').actualBoundingBoxAscent || 70
  const foot = snap(y + h / 2, f.rows)
  const sy = (foot - snap(y - h / 2, f.rows)) / cap
  const gap = Math.max(1, Math.round((h / f.pitch) * 0.07)) * f.pitch
  const signs = [...text].map((sign, i) => {
    const m = g.measureText(sign)
    const ink = sign === ' ' ? cap * 0.3 : m.actualBoundingBoxLeft + m.actualBoundingBoxRight || 1
    // Slanted neighbours already lean away from each other.
    return { sign, m, ink, gap: i === 0 || /[VWY]A|A[VWY]/.test(text[i - 1] + sign) ? 0 : gap }
  })
  const inks = signs.reduce((sum, s) => sum + s.ink, 0)
  const gaps = signs.reduce((sum, s) => sum + s.gap, 0)
  const sx = Math.min((w - gaps) / inks, sy * maxStretch)
  let at = x - (inks * sx + gaps) / 2
  for (const { sign, m, ink, gap: before } of signs) {
    const from = snap((at += before), f.cols)
    const to = Math.max(from + f.pitch, snap((at += ink * sx), f.cols))
    if (sign === ' ') continue
    const up = m.actualBoundingBoxAscent
    const down = m.actualBoundingBoxDescent
    // Round letters are drawn a touch taller than straight ones. In bars that leaves a stray one sticking out.
    const head = Math.abs(up - cap) < cap * 0.08 ? cap : up
    const tail = Math.abs(down) < cap * 0.08 ? 0 : down
    g.save()
    g.translate(from, foot - head * sy)
    g.scale((to - from) / ink, ((head + tail) * sy) / (up + down || 1))
    g.fillText(sign, m.actualBoundingBoxLeft, up)
    g.restore()
  }
}

/** Where the name sits on the opening screen. The page lines its text up with it. */
export function nameBox(f: Spec) {
  return f.tall
    ? { w: f.vw * 0.9, line: f.vh * 0.118, gap: f.vh * 0.042, y: f.vh * 0.155, z: 1.75 }
    : { w: f.vw * 0.87, line: f.vh * 0.226, gap: f.vh * 0.084, y: f.vh * 0.118, z: 1.75 }
}

function name(f: Spec) {
  const b = nameBox(f)
  const out = raster(f, (g) => {
    tone(g, 1)
    letters(g, f, profile.firstName.toUpperCase(), 0, -b.y - (b.line + b.gap) / 2, b.w, b.line)
    letters(g, f, profile.lastName.toUpperCase(), 0, -b.y + (b.line + b.gap) / 2, b.w, b.line)
  })
  for (let i = 0; i < out.length; i++) out[i] *= b.z
  return out
}

/** Whatever the visitor types, as big as it will go. */
function writing(f: Spec, text: string) {
  const words = text.trim().toUpperCase().split(/\s+/)
  let lines = [words.join(' ')]
  // Break where the two lines come out most even.
  if (words.length > 1 && lines[0].length > (f.tall ? 5 : 8)) {
    let best = Infinity
    for (let k = 1; k < words.length; k++) {
      const a = words.slice(0, k).join(' ')
      const b = words.slice(k).join(' ')
      const d = Math.max(a.length, b.length)
      if (d < best) {
        best = d
        lines = [a, b]
      }
    }
  }
  // It sits where the name does, clear of the text below it.
  const w = f.vw * 0.88
  const h = Math.min((f.vh * (f.tall ? 0.26 : 0.48)) / lines.length, w * (lines.length > 1 ? 0.26 : 0.37))
  const y = nameBox(f).y
  const out = raster(f, (g) => {
    tone(g, 1)
    lines.forEach((l, i) => letters(g, f, l, 0, (i - (lines.length - 1) / 2) * h * 1.3 - y, w, h, 2.2))
  })
  for (let i = 0; i < out.length; i++) out[i] *= 1.75
  return out
}

/** Draws in a box from -1 to 1 around a seat, y down. */
function icon(f: Spec, seat: Seat, draw: (g: G) => void, height: number, crisp = true) {
  const out = raster(f, (g) => {
    g.translate(seat.x, -seat.y)
    g.scale(seat.size / 2, seat.size / 2)
    draw(g)
  }, crisp)
  for (let i = 0; i < out.length; i++) out[i] *= height
  return out
}
const poly = (g: G, pts: number[][], fill = true) => {
  g.beginPath()
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
  if (fill) {
    g.closePath()
    g.fill()
  } else g.stroke()
}
const disc = (g: G, x: number, y: number, r: number) => {
  g.beginPath()
  g.arc(x, y, r, 0, Math.PI * 2)
  g.fill()
}
const box = (g: G, x: number, y: number, w: number, h: number, r = 0.04) => {
  g.beginPath()
  g.roundRect(x, y, w, h, r)
  g.fill()
}

/* The four questions ------------------------------------------------------ */

const questions: ((g: G) => void)[] = [
  // Where is time lost? An hourglass.
  (g) => {
    tone(g, 0.42)
    poly(g, [[-0.6, -0.78], [0.6, -0.78], [0.6, -0.56], [0.1, -0.02], [0.1, 0.02], [0.6, 0.56], [0.6, 0.78], [-0.6, 0.78], [-0.6, 0.56], [-0.1, 0.02], [-0.1, -0.02], [-0.6, -0.56]])
    tone(g, 0.8)
    poly(g, [[-0.36, -0.44], [0.36, -0.44], [0.05, -0.08], [0.05, 0.4], [0.5, 0.72], [-0.5, 0.72], [-0.05, 0.4], [-0.05, -0.08]])
    tone(g, 1)
    box(g, -0.78, -0.98, 1.56, 0.2, 0.08)
    box(g, -0.78, 0.78, 1.56, 0.2, 0.08)
  },
  // How is it really measured? A target.
  (g) => {
    ;[[0.98, 0.32], [0.79, 0.12], [0.6, 0.55], [0.41, 0.2], [0.22, 1]].forEach(([r, v]) => {
      tone(g, v)
      disc(g, 0, 0, r)
    })
  },
  // What next? An arrow that climbs as it points.
  (g) => {
    const steps = 7
    for (let i = 0; i < steps; i++) {
      tone(g, 0.3 + (i / steps) * 0.46)
      g.fillRect(-0.96 + i * 0.158, -0.25, 0.17, 0.5)
    }
    tone(g, 1)
    poly(g, [[0.12, -0.74], [0.98, 0], [0.12, 0.74]])
  },
  // Who is asking? A greeting.
  (g) => {
    if (!hello) return
    const w = 2.16
    const h = (w * hello.naturalHeight) / hello.naturalWidth
    g.drawImage(hello, -w / 2, -h / 2, w, h)
  },
]

/* One picture for each project -------------------------------------------- */

const pictures: Record<string, (g: G) => void> = {
  // An alert goes to whoever owns the account.
  'hiring-alerts': (g) => {
    tone(g, 0.4)
    g.lineWidth = 0.09
    ;[0.86, 1.06].forEach((r) => {
      ;[0, Math.PI].forEach((a) => {
        g.beginPath()
        g.arc(0, -0.06, r, a - 0.42, a + 0.42)
        g.stroke()
      })
    })
    tone(g, 0.72)
    g.beginPath()
    g.moveTo(-0.6, 0.5)
    g.bezierCurveTo(-0.36, 0.26, -0.5, -0.66, 0, -0.68)
    g.bezierCurveTo(0.5, -0.66, 0.36, 0.26, 0.6, 0.5)
    g.closePath()
    g.fill()
    disc(g, 0, -0.74, 0.12)
    tone(g, 1)
    box(g, -0.7, 0.42, 1.4, 0.17, 0.08)
    disc(g, 0, 0.78, 0.17)
  },
  // It reads the code people wrote.
  'github-scorer': (g) => {
    g.lineWidth = 0.23
    tone(g, 0.7)
    poly(g, [[-0.46, -0.52], [-0.98, 0], [-0.46, 0.52]], false)
    poly(g, [[0.46, -0.52], [0.98, 0], [0.46, 0.52]], false)
    tone(g, 1)
    poly(g, [[0.17, -0.7], [-0.17, 0.7]], false)
  },
  // A campus.
  'fpc-ms': (g) => {
    tone(g, 0.36)
    box(g, -1, 0.66, 2, 0.2, 0.03)
    tone(g, 0.5)
    box(g, -0.88, 0.5, 1.76, 0.18, 0.02)
    tone(g, 0.72)
    ;[-0.68, -0.24, 0.2, 0.64].forEach((x) => box(g, x - 0.08, -0.26, 0.2, 0.78, 0.02))
    tone(g, 0.86)
    box(g, -0.9, -0.4, 1.8, 0.17, 0.02)
    tone(g, 1)
    poly(g, [[-0.98, -0.44], [0, -0.96], [0.98, -0.44]])
  },
  // A resume, with the lines that match standing out.
  'ats-screener': (g) => {
    tone(g, 0.34)
    poly(g, [[-0.68, -0.96], [0.36, -0.96], [0.68, -0.64], [0.68, 0.96], [-0.68, 0.96]])
    tone(g, 0.6)
    poly(g, [[0.36, -0.96], [0.68, -0.64], [0.36, -0.64]])
    ;[[-0.62, 0.5, 0], [-0.36, 0.9, 1], [-0.1, 0.66, 0], [0.16, 0.96, 1], [0.42, 0.74, 0], [0.68, 0.84, 1]].forEach(([y, w, hit]) => {
      tone(g, hit ? 1 : 0.58)
      box(g, -0.5, y - 0.065, w, 0.13, 0.05)
    })
  },
  // Orders arriving.
  'live-sales': (g) => {
    const pts = [[-0.98, 0.42], [-0.58, 0.02], [-0.22, 0.24], [0.2, -0.36], [0.5, -0.1], [0.9, -0.74]]
    tone(g, 0.3)
    poly(g, [...pts, [0.9, 0.82], [-0.98, 0.82]])
    tone(g, 0.82)
    g.lineWidth = 0.17
    poly(g, pts, false)
    tone(g, 1)
    disc(g, 0.9, -0.74, 0.2)
  },
  // Three price tiers on one tag.
  'ecom-intelligence': (g) => {
    g.save()
    g.rotate(-0.62)
    g.beginPath()
    g.moveTo(-1.02, 0)
    g.lineTo(-0.62, -0.5)
    g.lineTo(0.94, -0.5)
    g.lineTo(0.94, 0.5)
    g.lineTo(-0.62, 0.5)
    g.closePath()
    g.clip()
    ;[[-1.1, 0.92, 0.42], [-0.18, 0.54, 0.7], [0.36, 0.7, 1]].forEach(([x, w, v]) => {
      tone(g, v)
      g.fillRect(x, -0.6, w, 1.2)
    })
    tone(g, 0)
    disc(g, -0.62, 0, 0.13)
    g.restore()
  },
  // The slice that leaves is 26.5%, the churn rate on the dashboard.
  churn: (g) => {
    const cut = 0.265 * Math.PI * 2
    const from = -Math.PI / 2 + 0.12
    const slice = (a: number, b: number, x: number, y: number) => {
      g.beginPath()
      g.moveTo(x, y)
      g.arc(x, y, 0.86, a, b)
      g.closePath()
      g.fill()
    }
    tone(g, 0.5)
    slice(from + cut, from + Math.PI * 2, -0.06, 0.06)
    tone(g, 1)
    const mid = from + cut / 2
    slice(from, from + cut, -0.06 + Math.cos(mid) * 0.22, 0.06 + Math.sin(mid) * 0.22)
  },
  // What people put in the basket.
  'customer-behaviour': (g) => {
    tone(g, 0.7)
    g.lineWidth = 0.13
    poly(g, [[-1, -0.7], [-0.74, -0.7], [-0.5, 0.34], [0.72, 0.34]], false)
    tone(g, 0.46)
    poly(g, [[-0.68, -0.48], [0.94, -0.48], [0.74, 0.2], [-0.52, 0.2]])
    tone(g, 0.86)
    ;[-0.36, -0.02, 0.32, 0.66].forEach((x) => g.fillRect(x - 0.05, -0.42, 0.1, 0.56))
    tone(g, 1)
    disc(g, -0.34, 0.68, 0.17)
    disc(g, 0.56, 0.68, 0.17)
  },
}

/** A project without a picture shows its first letter. */
const pictureOf = (id = '') =>
  pictures[id] ??
  ((g: G) => {
    tone(g, 1)
    fit(g, (projects.find((p) => p.id === id)?.name ?? '?')[0].toUpperCase(), 0, 0, 1.6, 1.7, 1.4)
  })

/** A project's picture on a tiny field of n by n bars, for buttons. Row 0 is the bottom. */
export function thumb(id: string, n: number) {
  const f: Spec = { cols: n, rows: n, pitch: 2.16 / n, w: 2.16, h: 2.16, vw: 2.16, vh: 2.16, tall: false }
  return icon(f, { x: 0, y: 0, size: 2 }, pictureOf(id), 1)
}

/* Skills ------------------------------------------------------------------ */

/** Every skill is a tower. Its height counts the projects here that use it. */
export type Tower = { group: number; skill: string; x: number; y: number; uses: number }
export const districtAt = (g: number): [number, number] => [((g % 3) - 1) * 0.7, g < 3 ? 0.42 : -0.42]
export const towers: Tower[] = skillGroups.flatMap((g, i) => {
  const [cx, cy] = districtAt(i)
  const per = g.skills.length > 6 ? 3 : g.skills.length > 4 ? 3 : 2
  const lines = Math.ceil(g.skills.length / per)
  return g.skills.map((skill, k) => {
    const row = Math.floor(k / per)
    const inRow = row === lines - 1 ? g.skills.length - row * per : per
    return { group: i, skill, x: cx + ((k % per) - (inRow - 1) / 2) * 0.2, y: cy - (row - (lines - 1) / 2) * 0.2, uses: projects.filter((p) => p.skills.includes(skill)).length }
  })
})
const mostUsed = Math.max(...towers.map((t) => t.uses))
export const towerHeight = (t: Tower, group: number, skill: string) => {
  const h = 0.7 + (t.uses / mostUsed) * 3.7
  if (group < 0) return h
  if (t.group !== group) return 0.3
  return (h + 0.4) * (skill ? (t.skill === skill ? 1.12 : 0.55) : 1.04)
}
/** Skills are spread wider than other shapes, because you can turn them. */
export const skillsSeat = (f: Spec): Seat => {
  const s = seatOf('side', f)
  return { ...s, size: s.size * (f.tall ? 1.04 : 1.02) }
}

/* The list ---------------------------------------------------------------- */

export type Shape = {
  /** Names the version that should be up. A new name sends a ripple. */
  key?: () => string
  still: (f: Spec, key: string) => Float32Array
  /** Moving parts, added every frame. `out` starts as a copy of the still shape. */
  live?: (out: Float32Array, f: Spec, time: number, still: Float32Array) => void
}

const blank = (f: Spec, v = 0) => new Float32Array(f.cols * f.rows).fill(v)
/** Calls back with each bar's place inside a seat, from -1 to 1. */
function each(f: Spec, s: Seat, fn: (i: number, x: number, y: number) => void) {
  const half = s.size / 2
  for (let r = 0, i = 0; r < f.rows; r++) {
    const y = ((r + 0.5) * f.pitch - f.h / 2 - s.y) / half
    for (let c = 0; c < f.cols; c++, i++) fn(i, ((c + 0.5) * f.pitch - f.w / 2 - s.x) / half, y)
  }
}

const noise = seeded(7)
const grit = Float32Array.from({ length: 4096 }, () => noise())
export const messScale = (f: Spec) => Math.min(1, f.w / 34)

export const shapes: Record<string, Shape> = {
  /** Flat and quiet, with one bar that stands out. */
  gate: {
    still: (f) => {
      const out = blank(f, 0.04)
      for (let i = 0; i < out.length; i++) out[i] = 0.04 + grit[(i * 7) & 4095] * 0.1
      return out
    },
    live: (out, f, time) => {
      // Rings run out from the bar, so it reads as something you could press.
      const mr = Math.floor(f.rows / 2)
      const mc = Math.floor(f.cols / 2)
      const beat = clamp(stage.key)
      for (let r = 0, i = 0; r < f.rows; r++) {
        for (let c = 0; c < f.cols; c++, i++) {
          const d = Math.hypot((c - mc) * f.pitch, (r - mr) * f.pitch)
          if (d < 14) out[i] += (0.42 * Math.exp(-d * 0.34) + 0.2 * Math.exp(-d * 0.2) * Math.sin(d * 2.4 - time * 2.6)) * beat
        }
      }
      out[mr * f.cols + mc] = 2.6 * stage.key
    },
  },

  hero: { still: name },

  /** Nothing lines up. */
  mess: {
    still: (f) => {
      const out = blank(f)
      const k = messScale(f)
      for (let i = 0; i < out.length; i++) {
        const a = grit[(i * 13 + (i >> 7)) & 4095]
        out[i] = (0.1 + Math.pow(a, 4) * 2.5) * k
      }
      return out
    },
    live: (out, f, time) => {
      const k = messScale(f)
      for (let r = 0, i = 0; r < f.rows; r++) {
        const band = Math.sin(r * 0.21 - time * 2.6) * 0.5 + 0.5
        for (let c = 0; c < f.cols; c++, i++) out[i] = out[i] * (0.62 + band * 0.62) + band * band * 0.34 * k * grit[(c * 31 + r * 17) & 4095]
      }
    },
  },

  ask: {
    key: () => String(stage.question),
    still: (f, key) => {
      const s = seatOf('side', f)
      const q = Number(key)
      return icon(f, q === 3 ? { ...s, size: s.size * 1.06 } : s, questions[q] ?? questions[0], 2.3)
    },
  },

  /** Four terraces, one for each year, each standing on the last. */
  vit: {
    still: (f) => {
      const out = blank(f)
      each(f, seatOf('side', f), (i, x, y) => {
        const d = Math.max(Math.abs(x), Math.abs(y)) / 0.84
        const step = d < 0.27 ? 4 : d < 0.51 ? 3 : d < 0.75 ? 2 : d < 1 ? 1 : 0
        out[i] = [0, 1, 2.1, 3.25, 4.4][step]
      })
      return out
    },
  },

  /** Eight bars, one for each metric. They move, because the monitor was live. */
  sabudh: {
    still: (f) => {
      const out = blank(f)
      each(f, seatOf('side', f), (i, x, y) => {
        if (Math.abs(y) > 0.2 || Math.abs(x) >= 1.12) return
        const u = ((x / 1.12 + 1) / 2) * 8
        if (Math.abs((u % 1) - 0.5) < 0.37) out[i] = 1 + Math.floor(u)
      })
      return out
    },
    live: (out, _f, time, still) => {
      const h = Array.from({ length: 8 }, (_, k) => 2.7 + Math.sin(time * 0.55 + k * 2.4) * 0.95 + Math.sin(time * 0.31 + k * 1.1) * 1.05)
      for (let i = 0; i < out.length; i++) if (still[i] > 0) out[i] = h[still[i] - 1]
    },
  },

  /** Nine stages. Each is narrower than the last, and higher. */
  faceprep: {
    still: (f) => {
      const out = blank(f)
      each(f, seatOf('side', f), (i, x, y) => {
        const u = ((y / 0.88 + 1) / 2) * 9
        if (u < 0 || u >= 9) return
        const k = Math.floor(u)
        if (Math.abs(x) < 0.84 - k * 0.082) out[i] = 0.5 + k * 0.48
      })
      return out
    },
    live: (out, f, time, still) => {
      // One stage lights after another, on repeat.
      const s = seatOf('side', f)
      const at = ((time * 0.34) % 1.35) * 9.6 - 0.4
      for (let r = 0; r < f.rows; r++) {
        const u = (((r + 0.5) * f.pitch - f.h / 2 - s.y) / (s.size * 0.88) + 0.5) * 9
        const lift = 0.5 * Math.exp(-((Math.floor(u) + 0.5 - at) ** 2) * 1.5)
        if (lift < 0.01) continue
        for (let i = r * f.cols, end = i + f.cols; i < end; i++) if (still[i] > 0) out[i] += lift
      }
    },
  },

  skills: {
    key: () => `${stage.group}/${stage.skill}`,
    still: (f, key) => {
      const out = blank(f)
      const [g, ...rest] = key.split('/')
      const skill = rest.join('/')
      const s = skillsSeat(f)
      const half = s.size / 2
      const r = 0.08 * half
      for (const t of towers) {
        const h = towerHeight(t, Number(g), skill)
        const x = s.x + t.x * half
        const y = s.y + t.y * half
        const c0 = Math.max(0, Math.round((x - r + f.w / 2) / f.pitch))
        const c1 = Math.min(f.cols, Math.round((x + r + f.w / 2) / f.pitch))
        const r0 = Math.max(0, Math.round((y - r + f.h / 2) / f.pitch))
        const r1 = Math.min(f.rows, Math.round((y + r + f.h / 2) / f.pitch))
        for (let a = r0; a < r1; a++) for (let b = c0; b < c1; b++) out[a * f.cols + b] = h
      }
      return out
    },
  },

  projects: {
    key: () => String(stage.project),
    still: (f, key) => icon(f, seatOf('upper', f), pictureOf(projects[Number(key)]?.id), 2.5),
    live: (out, f, time, still) => {
      // The newest order on the live dashboard keeps beating.
      if (projects[stage.project]?.id !== 'live-sales') return
      const beat = Math.pow(0.5 + 0.5 * Math.sin(time * 4.2), 6) * 0.9
      for (let i = 0; i < out.length; i++) if (still[i] > 2.45) out[i] += beat
      void f
    },
  },

  /** A hundred blocks. Each result raises its share. */
  results: {
    key: () => String(stage.result),
    still: (f, key) => {
      const out = blank(f)
      const n = blocksFor(Number(key))
      each(f, seatOf('side', f), (i, x, y) => {
        const u = ((x + 1) / 2) * 10
        const v = ((y + 1) / 2) * 10
        if (u < 0 || v < 0 || u >= 10 || v >= 10) return
        if (Math.abs((u % 1) - 0.5) > 0.41 || Math.abs((v % 1) - 0.5) > 0.41) return
        out[i] = Math.floor(v) * 10 + Math.floor(u) < n ? 2.15 : 0.24
      })
      return out
    },
  },

  /** Pads that ride under the cards. */
  play: {
    still: (f) => blank(f),
    live: (out, f) => {
      for (let k = 0; k < MAX_NODES; k++) {
        const { pos, w, half } = stage.nodes[k]
        if (w < 0.02) continue
        const [hw, hh] = half
        const soft = f.pitch * 2.2
        const c0 = Math.max(0, Math.floor((pos.x - hw - soft + f.w / 2) / f.pitch))
        const c1 = Math.min(f.cols, Math.ceil((pos.x + hw + soft + f.w / 2) / f.pitch))
        const r0 = Math.max(0, Math.floor((pos.y - hh - soft + f.h / 2) / f.pitch))
        const r1 = Math.min(f.rows, Math.ceil((pos.y + hh + soft + f.h / 2) / f.pitch))
        for (let r = r0; r < r1; r++) {
          const dy = Math.max(0, Math.abs((r + 0.5) * f.pitch - f.h / 2 - pos.y) - hh)
          for (let c = c0; c < c1; c++) {
            const dx = Math.max(0, Math.abs((c + 0.5) * f.pitch - f.w / 2 - pos.x) - hw)
            const h = w * 0.92 * smooth(soft, 0, Math.hypot(dx, dy))
            const i = r * f.cols + c
            if (h > out[i]) out[i] = h
          }
        }
      }
    },
  },

  /** Still water. */
  contact: {
    still: (f) => blank(f),
    live: (out, f, time) => {
      const p = f.pitch
      for (let r = 0, i = 0; r < f.rows; r++) {
        const y = r * p
        const a = Math.sin(y * 0.62 - time * 0.7) * 0.2
        for (let c = 0; c < f.cols; c++, i++) {
          const x = c * p
          out[i] = 0.52 + a + Math.sin(x * 0.36 + y * 0.2 + time * 0.62) * 0.2 + Math.sin(x * 0.17 - y * 0.41 - time * 0.45) * 0.16
        }
      }
    },
  },

  /** The visit itself: high where the pointer spent its time. */
  end: {
    still: (f) => blank(f),
    live: (out, f, time) => {
      const tr = stage.trace
      let max = 0
      for (let i = 0; i < tr.length; i++) if (tr[i] > max) max = tr[i]
      const seat = seatOf('map', f)
      const s = { x: 0, y: seat.y, w: f.vw * (f.tall ? 0.9 : 0.54), h: seat.size }
      for (let r = 0, i = 0; r < f.rows; r++) {
        const v = 0.5 - ((r + 0.5) * f.pitch - f.h / 2 - s.y) / s.h
        for (let c = 0; c < f.cols; c++, i++) {
          const u = ((c + 0.5) * f.pitch - f.w / 2 - s.x) / s.w + 0.5
          if (u < 0 || v < 0 || u > 1 || v > 1) continue
          // Frame it, so an empty visit still shows where it will appear.
          const rim = Math.min(u * s.w, (1 - u) * s.w, v * s.h, (1 - v) * s.h)
          if (rim < f.pitch * 1.01) {
            out[i] = 0.55
            continue
          }
          if (max <= 0) {
            out[i] = 0.2 + 0.16 * Math.sin(u * 9 + time) * Math.sin(v * 7 - time * 0.7)
            continue
          }
          const gx = clamp(u * TRACE_W - 0.5, 0, TRACE_W - 1.001)
          const gy = clamp(v * TRACE_H - 0.5, 0, TRACE_H - 1.001)
          const x0 = Math.floor(gx)
          const y0 = Math.floor(gy)
          const fx = gx - x0
          const fy = gy - y0
          const k = y0 * TRACE_W + x0
          const a = tr[k] + (tr[k + 1] - tr[k]) * fx
          const b = tr[k + TRACE_W] + (tr[k + TRACE_W + 1] - tr[k + TRACE_W]) * fx
          out[i] = 0.06 + Math.pow((a + (b - a) * fy) / max, 0.55) * 3.1
        }
      }
    },
  },
}

/** How many of the hundred blocks a result raises. A count uses one block for every hundred. */
export function blocksFor(i: number) {
  const r = results[i]
  if (!r) return 0
  return Math.round(clamp(r.suffix === '%' ? r.value : r.value / 100, 0, 100))
}

export { writing as writeShape }
