/**
 * Colour. One heat scale runs through the whole site: cold blue at the top,
 * then raspberry, crimson and vermilion through the career, white-hot at the
 * skills, a dark gallery for the projects, and daylight at the end.
 *
 * Each room is one stretch of that scale. The bars, the text and the buttons
 * all read their colours from here.
 */
export type Room = {
  id: string
  /** Bar colours from the floor up, evenly spaced. */
  ramp: string[]
  /** Bar height at which the ramp ends. */
  top: number
  /** Where shadows go. Never black: a darker cut of the same pigment. */
  deep: string
  /** Behind the bars, and what distance fades into. */
  sky: string
  /** Text, secondary text, and the one accent. */
  ink: string
  dim: string
  hot: string
  /** Main button: face, text, side. */
  key: string
  keyInk: string
  keySide: string
}

const night = '#0b0d3a'

const blue = { ink: '#ffffff', dim: '#d9ddff', hot: '#ffc48f', key: '#ffffff', keyInk: '#1a26cf', keySide: '#9aa4ff' }
const gallery = { deep: '#04051c', sky: '#0b0d30', ink: '#ffffff', dim: '#c9cde8', key: '#ffffff', keyInk: '#0b0d3a', keySide: '#8d93bd', top: 2.6 }
const floor = '#141740'

export const rooms: Room[] = [
  { id: 'gate', ramp: ['#141b86', '#2d3cf2', '#ff5a2e', '#ffc48f'], top: 2.7, deep: '#060830', sky: '#0a0e4a', ...blue, keyInk: '#0b0f4c' },
  { id: 'hero', ramp: ['#2230e4', '#4a36ee', '#ff5a2e', '#ffb867', '#fff4e6'], top: 1.8, deep: '#0a0e66', sky: '#1f2cd8', ...blue },
  { id: 'mess', ramp: ['#12154f', '#2b38f0', '#6a5bff', '#ff5a2e', '#ffc48f'], top: 3, deep: '#050622', sky: '#090b2e', ...blue, keyInk: '#0b0d3a' },
  { id: 'ask', ramp: ['#d3dbff', '#8c9bff', '#2f3df2', '#1a22b8'], top: 2.4, deep: '#7d8ae6', sky: '#dbe2ff', ink: night, dim: '#323766', hot: '#c93306', key: '#1f2be0', keyInk: '#ffffff', keySide: '#0d1487' },
  { id: 'vit', ramp: ['#5c1150', '#b3205f', '#ff6f7d', '#ffd9c9'], top: 4.6, deep: '#260422', sky: '#480c3f', ink: '#ffffff', dim: '#f6d3e4', hot: '#ffab91', key: '#ffffff', keyInk: '#5c1150', keySide: '#d98bb0' },
  { id: 'sabudh', ramp: ['#a01539', '#e8382c', '#ff8a3c', '#ffe1a6'], top: 5, deep: '#4c0726', sky: '#8c1235', ink: '#ffffff', dim: '#ffdcd8', hot: '#ffc56b', key: '#ffffff', keyInk: '#8c1235', keySide: '#f0928f' },
  { id: 'faceprep', ramp: ['#c22f0c', '#ff6a1f', '#ffb54a', '#fff3cf'], top: 4.8, deep: '#6b1208', sky: '#b0290a', ink: '#ffffff', dim: '#ffe6d9', hot: '#ffd98a', key: '#ffffff', keyInk: '#a02508', keySide: '#ffb08c' },
  { id: 'skills', ramp: ['#ffb52e', '#ff8420', '#e8382c', '#7d0f33'], top: 4.6, deep: '#c4560a', sky: '#ffbe45', ink: '#2b0a1f', dim: '#54243a', hot: '#a4102f', key: '#2b0a1f', keyInk: '#ffffff', keySide: '#0f020a' },
  { id: 'p0', ramp: [floor, '#b3261a', '#ff5a2e', '#ffd3bd'], hot: '#ff9a7a', ...gallery },
  { id: 'p1', ramp: [floor, '#1f2be0', '#5b69ff', '#dfe3ff'], hot: '#aab3ff', ...gallery },
  { id: 'p2', ramp: [floor, '#8e1450', '#e0336f', '#ffc9db'], hot: '#ff8fb5', ...gallery },
  { id: 'p3', ramp: [floor, '#b35c00', '#ffa826', '#fff0cc'], hot: '#ffc46b', ...gallery },
  { id: 'p4', ramp: [floor, '#0f5fb8', '#2f9bff', '#d6edff'], hot: '#8cc6ff', ...gallery },
  { id: 'p5', ramp: [floor, '#a01539', '#f0442e', '#ffd9b8'], hot: '#ff9a80', ...gallery },
  { id: 'p6', ramp: [floor, '#6d1a6a', '#c43fa6', '#ffd2f0'], hot: '#f39ae0', ...gallery },
  { id: 'p7', ramp: [floor, '#a8480a', '#ff7f2a', '#ffe4bf'], hot: '#ffb27a', ...gallery },
  { id: 'results', ramp: ['#eceffc', '#ffb54a', '#ff6a1f', '#d92a0a'], top: 2.4, deep: '#a9b0dc', sky: '#f6f7ff', ink: night, dim: '#3c4170', hot: '#c93306', key: '#d92a0a', keyInk: '#ffffff', keySide: '#8a1404' },
  { id: 'play', ramp: ['#ff8fb3', '#ff6f9c', '#ffd0df', '#ffffff'], top: 2, deep: '#c22763', sky: '#ff9cbc', ink: '#38061c', dim: '#5e1a38', hot: '#8c0836', key: '#38061c', keyInk: '#ffffff', keySide: '#14000a' },
  { id: 'contact', ramp: ['#bccbff', '#d6e0ff', '#f2f5ff', '#ffffff'], top: 1.5, deep: '#8397ea', sky: '#d6e0ff', ink: night, dim: '#30356a', hot: '#1f2be0', key: '#1f2be0', keyInk: '#ffffff', keySide: '#0d1487' },
  { id: 'end', ramp: ['#10133f', '#1f2be0', '#8e1450', '#e8382c', '#ffa826', '#fff6dd'], top: 3.4, deep: '#04051c', sky: '#0a0c30', ...blue, keyInk: '#0b0d3a' },
]

export const rowOf = (id: string) => rooms.findIndex((r) => r.id === id)
const inGallery = rooms.filter((r) => /^p\d+$/.test(r.id)).length
/** The room a project hangs in. When there are more projects than rooms, the colours start again. */
export const galleryRow = (i: number) => rowOf(`p${i % inGallery}`)
export const isLight = (r: Room) => luminance(r.ink) < 0.3

export function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16)
  return [n >> 16, (n >> 8) & 255, n & 255]
}

/** WCAG relative luminance, 0 to 1. */
export function luminance(hex: string) {
  const [r, g, b] = rgb(hex).map((v) => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
export const contrast = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}

/** Colour of a room at a height, as 0 to 255 channels. */
export function rampAt(r: Room, u: number, out: number[] = [0, 0, 0]) {
  const x = Math.min(1, Math.max(0, u)) * (r.ramp.length - 1)
  const i = Math.min(r.ramp.length - 2, Math.floor(x))
  const a = rgb(r.ramp[i])
  const b = rgb(r.ramp[i + 1])
  for (let c = 0; c < 3; c++) out[c] = a[c] + (b[c] - a[c]) * (x - i)
  return out
}

/**
 * All rooms as one small picture, a row per room, so the graphics chip can
 * blend from one to the next. Columns: ramp, then shadow colour (its alpha
 * holds the ramp height), then sky.
 */
export const PALETTE_W = 64
export const RAMP_W = 56
export const TOP_SCALE = 8
export function paletteData() {
  const d = new Uint8Array(PALETTE_W * rooms.length * 4)
  const c = [0, 0, 0]
  rooms.forEach((r, y) => {
    for (let x = 0; x < PALETTE_W; x++) {
      const i = (y * PALETTE_W + x) * 4
      const col = x < RAMP_W ? rampAt(r, x / (RAMP_W - 1), c) : rgb(x < 60 ? r.deep : r.sky)
      d[i] = col[0]
      d[i + 1] = col[1]
      d[i + 2] = col[2]
      d[i + 3] = x < RAMP_W ? 255 : Math.round((r.top / TOP_SCALE) * 255)
    }
  })
  return d
}

/** Sends a room's colours to the page. Registered properties ease by themselves. */
export function paintPage(row: number) {
  const r = rooms[row]
  const s = document.documentElement.style
  const set = (k: string, v: string) => s.setProperty(k, v)
  set('--ink', r.ink)
  set('--ink-dim', r.dim)
  set('--signal', r.hot)
  set('--paper', r.ramp[0])
  set('--deep', r.deep)
  set('--sky', r.sky)
  set('--key', r.key)
  set('--key-ink', r.keyInk)
  set('--key-side', r.keySide)
}
