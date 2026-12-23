import type { Project } from '@/content'
import { seeded } from '@/lib/math'

/**
 * Covers for projects that have no published screenshots. These are drawings
 * of how each one works, using real figures from its repository, and they are
 * never dressed up as the product's interface. Each uses its project's own
 * colours from scene/rooms.ts, and everything in them is made of blocks.
 */
export const COVER_W = 1280
export const COVER_H = 720
type G = CanvasRenderingContext2D

const white = '#ffffff'
const night = '#141740'
const display = (px: number, weight = 700) => `${weight} ${px}px "Anybody Variable", sans-serif`
const text = (px: number, weight = 500) => `${weight} ${px}px "Instrument Sans Variable", sans-serif`

const fill = (g: G, colour: string) => {
  g.fillStyle = colour
  g.fillRect(0, 0, COVER_W, COVER_H)
}
/** A key: a rounded block with its side showing underneath. */
const key = (g: G, x: number, y: number, w: number, h: number, face: string, side: string, depth = 10, r = 12) => {
  g.fillStyle = side
  g.beginPath()
  g.roundRect(x, y + depth, w, h, r)
  g.fill()
  g.fillStyle = face
  g.beginPath()
  g.roundRect(x, y, w, h, r)
  g.fill()
}

function merge(g: G) {
  fill(g, night)
  const r = seeded(5)
  const cx = 700
  const cy = 360
  // Many listings, some of them the same job twice.
  for (let i = 0; i < 18; i++) {
    const y = 20 + i * 39
    const n = 4 + Math.floor(r() * 4)
    const twin = i % 5 === 2
    const end = 96 + n * 44
    g.strokeStyle = twin ? 'rgba(255,211,189,.8)' : 'rgba(255,154,122,.32)'
    g.lineWidth = twin ? 4 : 2.5
    g.beginPath()
    g.moveTo(end, y + 12)
    g.bezierCurveTo(end + 130, y + 12, 440, cy + (y - cy) * 0.22, cx - 92, cy + (y - cy) * 0.18)
    g.stroke()
    for (let k = 0; k < n; k++) {
      g.fillStyle = twin ? '#ffd3bd' : ['#5d1c2c', '#8d2521', '#b3261a'][Math.floor(r() * 3)]
      g.beginPath()
      g.roundRect(48 + k * 44, y, 34, 24, 5)
      g.fill()
    }
  }
  // Clean alerts out, one per account owner.
  for (let i = 0; i < 4; i++) {
    const y = 120 + i * 160
    g.strokeStyle = '#ff5a2e'
    g.lineWidth = 6
    g.beginPath()
    g.moveTo(cx + 92, cy + (y - cy) * 0.14)
    g.bezierCurveTo(cx + 210, cy + (y - cy) * 0.2, cx + 180, y, cx + 300, y)
    g.stroke()
    key(g, cx + 300, y - 48, 150, 92, '#ff5a2e', '#8d2013')
    g.strokeStyle = '#4a0d05'
    g.lineWidth = 6
    g.lineJoin = 'round'
    g.beginPath()
    g.moveTo(cx + 322, y - 26)
    g.lineTo(cx + 375, y + 10)
    g.lineTo(cx + 428, y - 26)
    g.stroke()
  }
  key(g, cx - 104, cy - 86, 208, 158, white, '#ff9a7a', 16, 22)
  g.fillStyle = night
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.font = display(42)
  g.fillText('One', cx, cy - 30)
  g.fillText('engine', cx, cy + 18)
}

function weights(g: G) {
  fill(g, night)
  const parts: [string, number, string, string][] = [
    ['Ownership', 35, white, '#8f97e6'],
    ['Depth', 30, '#aab3ff', '#525fd6'],
    ['Code quality', 20, '#5b69ff', '#2a36b8'],
    ['Role fit', 15, '#ff8a5c', '#a8401c'],
  ]
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  parts.forEach(([name, value, face, side], i) => {
    const x = 190 + i * 300
    // One block is five points.
    const n = value / 5
    for (let k = 0; k < n; k++) key(g, x - 86, 556 - k * 58, 172, 40, face, side, 11, 9)
    g.fillStyle = face
    g.font = display(64, 800)
    g.fillText(String(value), x, 556 - n * 58)
    g.fillStyle = white
    g.font = text(34)
    g.fillText(name, x, 664)
  })
}

function system(g: G) {
  fill(g, night)
  const iso = (x: number, y: number, z: number): [number, number] => [386 + (x - y) * 0.74, 337 + (x + y) * 0.37 - z]
  const quad = (pts: [number, number][], colour: string) => {
    g.fillStyle = colour
    g.beginPath()
    pts.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p)))
    g.closePath()
    g.fill()
  }
  const block = (x: number, y: number, s: number, z: number, h: number, top: string, left: string, right: string) => {
    quad([iso(x, y + s, z), iso(x + s, y + s, z), iso(x + s, y + s, z - h), iso(x, y + s, z - h)], left)
    quad([iso(x + s, y, z), iso(x + s, y + s, z), iso(x + s, y + s, z - h), iso(x + s, y, z - h)], right)
    quad([iso(x, y, z), iso(x + s, y, z), iso(x + s, y + s, z), iso(x, y + s, z)], top)
  }
  const layers: [string, string, string, string, string][] = [
    ['Zoho CRM', 'read every 15 minutes', '#8e1450', '#5a0c33', '#6f103f'],
    ['Postgres', 'its own fast copy', '#e0336f', '#961f49', '#b8285b'],
    ['Next.js', 'scoreboard, pipeline, drives', '#ffc9db', '#c77f99', '#e3a3b9'],
  ]
  layers.forEach(([name, note, top, left, right], i) => {
    const z = (i - 1) * 132
    // Each layer is a tray of blocks.
    for (let a = 0; a < 5; a++) for (let b = 0; b < 5; b++) block(-210 + a * 86, -210 + b * 86, 76, z, 38, top, left, right)
    const [lx, ly] = iso(220, -210, z)
    g.textAlign = 'left'
    g.textBaseline = 'middle'
    g.fillStyle = white
    g.font = display(46)
    g.fillText(name, lx + 44, ly - 6)
    g.font = text(31)
    g.fillStyle = '#ffc9db'
    g.fillText(note, lx + 44, ly + 40)
  })
}

function match(g: G) {
  fill(g, '#ffc46b')
  const r = seeded(19)
  const column = (x: number, title: string) => {
    key(g, x, 62, 430, 720, '#fffaf0', '#b35c00', 14, 18)
    g.fillStyle = '#3d2103'
    g.font = display(36)
    g.textAlign = 'left'
    g.textBaseline = 'middle'
    g.fillText(title, x + 38, 122)
    const words: { x: number; y: number; w: number }[] = []
    for (let row = 0; row < 13; row++) {
      let wx = x + 38
      while (wx < x + 380) {
        const w = Math.min(36 + r() * 84, x + 392 - wx)
        if (w > 20) words.push({ x: wx, y: 186 + row * 42, w })
        wx += w + 14
      }
    }
    return words
  }
  const A = column(110, 'Job description')
  const B = column(740, 'Resume')
  g.fillStyle = 'rgba(61,33,3,.17)'
  for (const w of [...A, ...B]) {
    g.beginPath()
    g.roundRect(w.x, w.y - 10, w.w, 20, 5)
    g.fill()
  }
  ;[2, 9, 15, 21, 28, 33, 40].forEach((h) => {
    const a = A[h % A.length]
    const b = B[(h * 3 + 5) % B.length]
    g.strokeStyle = '#b35c00'
    g.lineWidth = 5
    g.beginPath()
    g.moveTo(a.x + a.w, a.y)
    g.bezierCurveTo(640, a.y, 640, b.y, b.x, b.y)
    g.stroke()
    for (const w of [a, b]) key(g, w.x, w.y - 14, w.w, 24, '#ff8a1f', '#8a4300', 5, 6)
  })
}

/** The 20 real product prices in the repository's cleaned dataset. */
const prices = [109.95, 22.3, 55.99, 15.99, 695, 168, 9.99, 10.99, 64, 109, 109, 114, 599, 999.99, 56.99, 29.95, 39.99, 9.85, 7.95, 12.99]

function bands(g: G) {
  const rows: [string, string, string, string, string, (p: number) => boolean][] = [
    ['Premium', '$75 and up', '#ffd9b8', '#c4301c', '#6d1208', (p) => p >= 75],
    ['Mid', '$25 to $75', '#f0442e', '#ffd9b8', '#8f1c10', (p) => p >= 25 && p < 75],
    ['Budget', 'under $25', '#7d0f2e', '#ff9a80', '#4a0419', (p) => p < 25],
  ]
  rows.forEach(([name, range, ground, face, side, test], i) => {
    const y = i * 240
    g.fillStyle = ground
    g.fillRect(0, y, COVER_W, 240)
    g.fillStyle = i ? white : '#4a0d05'
    g.textAlign = 'left'
    g.textBaseline = 'middle'
    g.font = display(74, 800)
    g.fillText(name, 56, y + 100)
    g.font = text(32)
    g.fillText(range, 60, y + 164)
    // One block per product, standing in a row. The pricier it is, the bigger the block.
    let x = 500
    prices.filter(test).sort((a, b) => a - b).forEach((p) => {
      const s = 24 + Math.sqrt(p) * 3
      key(g, x, y + 178 - s, s, s, face, side, 8, 8)
      x += s + 18
    })
  })
}

const drawings = { merge, weights, system, match, bands }

export function drawCover(kind: NonNullable<Project['drawing']>, canvas = document.createElement('canvas')) {
  canvas.width = COVER_W
  canvas.height = COVER_H
  const g = canvas.getContext('2d')
  if (g) drawings[kind](g)
  return canvas
}
