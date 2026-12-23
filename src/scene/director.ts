import type { SectionId } from '@/config/site'
import { reducedMotion } from '@/lib/device'
import { clamp, damp, lerp, smooth } from '@/lib/math'
import { getState, setState } from '@/lib/store'
import type { Spec } from './field'
import { galleryRow, isLight, rooms, rowOf } from './rooms'
import { nameBox, seatOf, skillsSeat, type Seat, type SeatId } from './shapes'
import { stage } from './stage'

/**
 * The director turns scroll position into one moment: where the camera is and
 * how it looks at the field. A section opts in with data-station="id".
 * Between two sections the director blends their shots.
 *
 * Every camera is described as an orbit around the shape's seat, which stays
 * put on the screen. From the front the field is a heat map. Tilt it and it
 * is a bar chart.
 */
type Shot = {
  id: string
  section: SectionId
  seat: SeatId
  /** Degrees. Pitch 0 looks straight on, 90 skims along the field. Turn is a turntable. */
  pitch: number
  yaw: number
  turn: number
  /** Distance, where 1 fills the screen with the field's front view. */
  zoom: number
  /** Extra distance on tall screens. */
  tallZoom: number
  /** How tall the shape looks from here at a distance of 1, as a share of its seat. */
  span: number
  fov: number
  /** Height the camera looks at. */
  z: number
  /** Nudges the picture sideways on wide screens, as a share of half the width. */
  shift: number
  /** Fog, as multiples of the camera's distance: clear up to, gone by. */
  fog: [number, number]
  /** How much the camera follows the pointer. */
  sway: number
  /** What a pointer does to the bars: height, then radius. */
  touch: [number, number]
  /** 0 lit from above, as on a wall. 1 lit from the side, as on a table. */
  table: number
  /** Quieten the bars behind text: x, y, half width, half height, strength. */
  clear: number[]
  clearTall: number[]
}

/** The 2D version looks straight on, and shows height by moving a bar's top up the screen: this far for each unit. */
export const LIFT = 0.4

const BESIDE = [-0.66, 0, 0.36, 1.1, 0.94]
const BELOW = [0, -0.62, 1.3, 0.5, 0.94]
const base: Omit<Shot, 'id' | 'section'> = {
  seat: 'side', pitch: 0, yaw: 0, turn: 0, zoom: 1, tallZoom: 1, span: 0.88, fov: 30, z: 0.4, shift: 0,
  fog: [1.15, 2.1], sway: 1, touch: [0.7, 1.5], table: 0,
  clear: BESIDE, clearTall: BELOW,
}

export const shots: Shot[] = [
  { ...base, id: 'hero', section: 'home', seat: 'full', pitch: 13, turn: 0, z: 0, touch: [0.95, 1.5], sway: 1.3, fog: [2, 4], clear: [0, -0.74, 1.4, 0.32, 0.9], clearTall: [0, -0.56, 1.4, 0.5, 0.92] },
  { ...base, id: 'mess', section: 'about', seat: 'full', pitch: 90, zoom: 0.62, fov: 74, fog: [0.1, 1.7], sway: 1.6, touch: [0, 1], table: 1, clear: [0, 0, 0.62, 0.42, 0.75], clearTall: [0, 0, 1.2, 0.4, 0.8] },
  { ...base, id: 'ask', section: 'about', pitch: 27, turn: -11, zoom: 1, z: 0.7 },
  { ...base, id: 'vit', section: 'journey', pitch: 60, turn: -36, zoom: 1.06, tallZoom: 1, span: 0.76, shift: -0.03, fov: 38, z: 1.5, table: 1, fog: [1.05, 1.7] },
  { ...base, id: 'sabudh', section: 'journey', pitch: 62, turn: 27, zoom: 1.06, tallZoom: 0.96, span: 0.66, shift: -0.03, fov: 38, z: 1.5, table: 1, fog: [1.05, 1.7] },
  { ...base, id: 'faceprep', section: 'journey', pitch: 58, turn: -26, zoom: 1.12, tallZoom: 0.94, span: 0.84, shift: -0.05, fov: 38, z: 1.7, table: 1, fog: [1.05, 1.7] },
  { ...base, id: 'skills', section: 'skills', pitch: 57, zoom: 1.02, tallZoom: 0.94, span: 0.74, shift: -0.01, fov: 36, z: 1.2, table: 1, fog: [1.1, 1.75] },
  { ...base, id: 'projects', section: 'projects', seat: 'upper', pitch: 25, zoom: 0.92, span: 1, z: 0.8, fov: 36, sway: 3, fog: [1.2, 2.2], clear: [0, -0.66, 1.4, 0.3, 0.92], clearTall: [0, -0.6, 1.4, 0.44, 0.92] },
  { ...base, id: 'results', section: 'results', pitch: 51, turn: 32, zoom: 1.1, tallZoom: 0.95, span: 0.8, shift: 0.01, fov: 36, z: 0.9, table: 1, fog: [1.05, 1.65] },
  { ...base, id: 'play', section: 'play', seat: 'full', touch: [0.35, 1.2], sway: 0.6, clear: [0, -0.04, 0.7, 0.5, 0.86], clearTall: [0, 0, 1.3, 0.5, 0.9] },
  { ...base, id: 'contact', section: 'contact', seat: 'full', pitch: 58, zoom: 0.72, table: 1, touch: [0.8, 1.8], fog: [0.9, 1.7], clear: [0, 0, 1.4, 1.2, 0.35], clearTall: [0, 0, 1.4, 1.2, 0.45] },
  { ...base, id: 'end', section: 'contact', seat: 'map', pitch: 26, zoom: 1.04, span: 1.14, z: 0, touch: [0.6, 1.3], fog: [1.3, 2.4], clear: [0, -0.76, 1.4, 0.3, 0.92], clearTall: [0, -0.62, 1.4, 0.42, 0.92] },
]
export const stationOf = (id: string) => shots.findIndex((s) => s.id === id)

/** The colour room of the station nearest to t. */
export function roomAt(t: number) {
  const { id } = shots[clamp(Math.round(t), 0, shots.length - 1)]
  return id === 'projects' ? galleryRow(stage.project) : rowOf(id)
}
/** The colours a typed word is written in: white-hot on cobalt, or blue on pale where the page is light. */
export const wordRoom = (t: number) => rowOf(isLight(rooms[roomAt(t)]) ? 'ask' : 'hero')

const rad = Math.PI / 180
/** The opening shot: low and close to the one bar that stands out. */
const GATE = { pitch: 64, turn: -38, zoom: 0.34, fov: 40, z: 1.1 }

type Point = { x: number; y: number; z: number }
const put = (p: Point, x: number, y: number, z: number) => {
  p.x = x
  p.y = y
  p.z = z
}

/** The camera for this frame. Read by the rig and the bars. */
export const view = {
  at: { x: 0, y: 0, z: 0 },
  pitch: 0,
  yaw: 0,
  turn: 0,
  dist: 30,
  fov: 30,
  frame: [0, 0] as [number, number],
  curl: 0,
  sway: 1,
  fog: [40, 60] as [number, number],
  /** Points at the light. Always one unit long. */
  sun: { x: -0.5, y: 0.62, z: 0.6 },
  touch: [0.8, 1.5] as [number, number],
  clear: [0, 0, 0, 0, 0],
  /** 0 lets tall bars show through the quiet area, 1 fades them too. */
  mute: 0,
  /** Where the shape sits, and how much smaller it is drawn above text. For the 2D version. */
  seatY: 0,
  fit: 1,
  /** 1 when a typed word has taken over the screen. On the opening screen it goes where the name was, so this stays 0. */
  front: 0,
}

export function seatFor(i: number, f: Spec): Seat {
  const s = shots[i]
  return s.id === 'skills' ? skillsSeat(f) : seatOf(s.seat, f)
}

type Zone = { index: number; id: string; top: number; height: number }
let zones: Zone[] = []
/** Where each section's text starts, as a share of the screen from the top. For shapes that stand above it. */
export const textTop: Record<string, number> = {}

function measure() {
  const y = window.scrollY
  zones = [...document.querySelectorAll<HTMLElement>('[data-station]')]
    .map((el) => {
      const r = el.getBoundingClientRect()
      const text = el.querySelector<HTMLElement>('.hero-copy, .side > :first-child, .project-info, .ending > :first-child')
      if (text) textTop[el.dataset.station!] = text.offsetTop / window.innerHeight
      return { index: stationOf(el.dataset.station!), id: el.dataset.station!, top: r.top + y, height: r.height }
    })
    .sort((a, b) => a.top - b.top)
  // A section without a shot of its own, such as a new job, shares the one before it.
  zones.forEach((z, i) => {
    if (z.index >= 0) return
    z.index = zones[i - 1]?.index ?? 0
    const host = shots[z.index].id
    textTop[host] = Math.min(textTop[host] ?? 1, textTop[z.id] ?? 1)
  })
}

/** Keeps the measurements fresh as the page, or a block of text, changes size. Returns a way to stop. */
export function watchLayout() {
  measure()
  const ro = new ResizeObserver(measure)
  ro.observe(document.body)
  document.querySelectorAll('.hero-copy, .side > *, .project-info, .ending > *').forEach((el) => ro.observe(el))
  window.addEventListener('resize', measure)
  return () => {
    ro.disconnect()
    window.removeEventListener('resize', measure)
  }
}

/** Reads the scroll position. Cheap: no layout is touched here. */
export function readScroll() {
  if (!zones.length) return
  const vh = window.innerHeight
  const y = window.scrollY
  const mid = y + vh / 2
  let t = 0
  for (let i = 0; i < zones.length; i++) {
    const z = zones[i]
    stage.local[z.id] = z.height > vh * 1.05 ? clamp((y - z.top) / (z.height - vh)) : clamp((mid - z.top) / z.height)
    const holdEnd = z.top + z.height - vh * 0.36
    if (mid <= holdEnd || i === zones.length - 1) {
      t = Math.max(t, z.index)
      break
    }
    const next = zones[i + 1]
    const holdStart = next.top + vh * 0.36
    if (mid < holdStart) {
      t = z.index + clamp((mid - holdEnd) / (holdStart - holdEnd)) * (next.index - z.index)
      break
    }
  }
  stage.targetT = t
}

type Cam = { at: Point; pitch: number; yaw: number; turn: number; zoom: number; fov: number; curl: number; frame: [number, number]; fit: number; clear: number[]; mute: number }
const make = (): Cam => ({ at: { x: 0, y: 0, z: 0 }, pitch: 0, yaw: 0, turn: 0, zoom: 1, fov: 30, curl: 0, frame: [0, 0], fit: 1, clear: [0, 0, 0, 0, 0], mute: 0 })
const A = make()
const B = make()

function place(i: number, f: Spec, short: number, out: Cam) {
  const s = shots[i]
  const seat = seatFor(i, f)
  // How far through this section you are, from -0.5 to 0.5. Gives each shot a slow drift.
  const p = (stage.local[s.id] ?? 0.5) - 0.5
  put(out.at, seat.x, seat.y, s.z)
  out.pitch = s.pitch
  out.yaw = s.yaw
  out.turn = s.turn
  out.zoom = s.zoom * (f.tall ? s.tallZoom : 1) * (1 + short * (s.table || s.id === 'projects' ? 0.08 : 0))
  out.fov = s.fov
  out.curl = 0
  out.frame[0] = seat.x / (f.vw / 2) + (f.tall ? 0 : s.shift)
  out.frame[1] = seat.y / (f.vh / 2)
  out.fit = 1
  out.mute = 0
  const from = f.tall ? s.clearTall : s.clear
  for (let k = 0; k < 5; k++) out.clear[k] = from[k]
  const words = s.id === 'end' || (f.tall && s.seat !== 'full') ? textTop[s.id] : 0
  if (words) {
    // Shape above, words below: it fits into whatever the text leaves free.
    const head = 64 / window.innerHeight
    const room = Math.max(words - head, 0.14) * 1.1
    // Never closer than the width of the screen allows.
    const closest = clamp(seat.size / (f.vw * 0.88), 0.78, 1)
    // The 2D version looks straight on, where every shape is as tall as its seat.
    const span = getState().flat ? Math.max(1.1, s.span * 1.06) : s.span
    out.fit = clamp((span * seat.size) / f.vh / room / out.zoom, closest, 1.8)
    out.zoom *= out.fit
    out.frame[1] = 1 - head - words
    const edge = 0.8 - 2 * words
    out.clear[1] = (edge - 1.1) / 2
    out.clear[3] = (edge + 1.1) / 2
    out.mute = 1
  }
  if (s.id === 'hero' && textTop.hero) {
    // The name goes between the top bar and the words, and shrinks if that is not enough.
    const b = nameBox(f)
    const head = 60 / window.innerHeight
    const room = Math.max(textTop.hero - head, 0.14)
    // Standing up, it takes a little more room than its outline.
    const rise = b.z * (getState().flat ? LIFT : 0.3)
    const height = 2 * b.line + b.gap + rise + f.vh * 0.035
    out.fit = clamp(height / f.vh / room, 1, 1.8)
    out.zoom *= out.fit
    const middle = (b.y + rise / 2) / (f.vh / 2) / out.fit
    // Tall screens centre it. Wide ones have a place for it already, and only move it down to clear the top bar.
    if (f.tall) out.frame[1] = 1 - 2 * head - room - middle
    else out.frame[1] = Math.min(0, 1 - 2 * head - height / f.vh / out.fit - middle)
  }
  if (s.id === 'mess') {
    // On the axis of the tube, near its mouth, moving in as you scroll.
    out.curl = 1
    const d = s.zoom * (f.vh / 2 / Math.tan((s.fov * rad) / 2))
    put(out.at, 0, -f.h * 0.46 + d + (p + 0.5) * f.h * 0.2, f.w / (Math.PI * 2))
    out.turn = 0
  }
  if (s.id === 'vit') out.turn += p * 46
  if (s.id === 'sabudh') out.turn -= p * 48
  if (s.id === 'faceprep') out.turn += p * 44
  if (s.id === 'results') out.turn -= p * 40
  if (s.id === 'ask') out.turn += p * 16
  if (s.id === 'projects') {
    out.yaw = Math.sin(p * 9) * 7
    out.pitch += Math.cos(p * 7) * 4
  }
  if (s.id === 'skills') out.turn = stage.turn / rad
  if (s.id === 'contact') out.turn = p * 10
}

export function direct(dt: number, f: Spec) {
  readScroll()
  if (stage.jump && zones.length) {
    stage.t = stage.targetT
    stage.jump = false
  }
  const last = stage.t
  if (reducedMotion) stage.t = Math.round(stage.targetT)
  else stage.t = damp(stage.t, stage.targetT, 6.5, dt)
  if (Math.abs(stage.t - stage.targetT) < 0.0004) stage.t = stage.targetT
  stage.velocity = damp(stage.velocity, (stage.t - last) / Math.max(dt, 0.001), 6, dt)

  const i = clamp(Math.floor(stage.t), 0, shots.length - 1)
  const j = Math.min(i + 1, shots.length - 1)
  const m = stage.t - i
  const e = m * m * (3 - 2 * m)
  const a = shots[i]
  const b = shots[j]
  const short = clamp((780 - window.innerHeight) / 200) * (f.tall ? 0 : 1)
  place(i, f, short, A)
  place(j, f, short, B)
  // Take the short way round between two turntable angles.
  B.turn += Math.round((A.turn - B.turn) / 360) * 360

  const n = (x: number, y: number) => lerp(x, y, e)
  put(view.at, n(A.at.x, B.at.x), n(A.at.y, B.at.y), n(A.at.z, B.at.z))
  view.pitch = n(A.pitch, B.pitch)
  view.yaw = n(A.yaw, B.yaw)
  view.turn = n(A.turn, B.turn)
  view.fov = n(A.fov, B.fov)
  // Step back a little on the way, so the wave that changes the shape is in view.
  let zoom = n(A.zoom, B.zoom) + Math.sin(m * Math.PI) * (A.curl || B.curl ? 0 : 0.1)
  view.curl = Math.pow(n(A.curl, B.curl), 1.3)
  view.frame[0] = n(A.frame[0], B.frame[0])
  view.frame[1] = n(A.frame[1], B.frame[1])
  view.fit = n(A.fit, B.fit)
  view.seatY = n(seatFor(i, f).y, seatFor(j, f).y)
  view.mute = n(A.mute, B.mute)
  view.sway = n(a.sway, b.sway)
  view.touch[0] = n(a.touch[0], b.touch[0]) * (1 - Math.min(1, view.curl * 3))
  view.touch[1] = n(a.touch[1], b.touch[1])

  // The opening pulls back from one bar until the whole field is in view.
  if (stage.gate < 1 && i === 0) {
    const g = smooth(0, 1, stage.gate)
    view.pitch = lerp(GATE.pitch, view.pitch, g)
    view.turn = lerp(GATE.turn, view.turn, smooth(0, 0.85, stage.gate))
    zoom = lerp(GATE.zoom * (f.tall ? 0.62 : 1), zoom, Math.pow(g, 1.4))
    view.fov = lerp(GATE.fov, view.fov, g)
    view.at.z = lerp(GATE.z, view.at.z, g)
    view.frame[1] = lerp(0.06, view.frame[1], g)
  }
  // Typed words need a front view, wherever you are on the page.
  const w = (view.front = smooth(0, 1, stage.wordOn) * clamp(stage.t * 2))
  if (w > 0) {
    const front = shots[0]
    put(view.at, view.at.x * (1 - w), view.at.y * (1 - w), view.at.z * (1 - w))
    view.pitch = lerp(view.pitch, front.pitch, w)
    view.yaw = lerp(view.yaw, 0, w)
    view.turn = lerp(view.turn, Math.round(view.turn / 360) * 360, w)
    view.fov = lerp(view.fov, front.fov, w)
    view.curl *= 1 - w
    view.frame[0] *= 1 - w
    view.frame[1] *= 1 - w
    zoom = lerp(zoom, 1, w)
  }
  view.dist = (zoom * f.vh) / 2 / Math.tan((view.fov * rad) / 2)
  const near = [n(a.fog[0], b.fog[0]), n(a.fog[1], b.fog[1])]
  if (stage.gate < 1 && i === 0) {
    near[0] = lerp(1.1, near[0], stage.gate)
    near[1] = lerp(3.4, near[1], stage.gate)
    view.touch[0] = 0.5
    view.touch[1] = 0.7
  }
  near[0] += 2 * stage.wordOn
  near[1] += 3 * stage.wordOn
  view.fog[0] = near[0] * view.dist
  view.fog[1] = near[1] * view.dist
  const table = (stage.gate < 1 && i === 0 ? 1 - smooth(0.2, 0.9, stage.gate) : n(a.table, b.table)) * (1 - stage.wordOn)
  const [sx, sy, sz] = [lerp(-0.52, -0.8, table), lerp(0.62, 0.06, table), 0.6]
  const long = Math.hypot(sx, sy, sz)
  put(view.sun, sx / long, sy / long, sz / long)
  for (let k = 0; k < 5; k++) view.clear[k] = n(A.clear[k], B.clear[k])
  if (stage.gate < 1 && i === 0) view.clear[4] *= smooth(0.6, 1, stage.gate)
  const now = clamp(Math.round(stage.t), 0, shots.length - 1)
  if (shots[now].id === 'play') view.clear[4] *= stage.panel
  // The page text is hidden behind a word, except on the opening screen.
  if (now > 0) view.clear[4] *= 1 - stage.wordOn

  const written = stage.word && stage.wordOn > 0.3
  const room = stage.heatTarget ? rowOf('end') : written ? wordRoom(now) : stage.gate < 0.4 && now === 0 ? rowOf('gate') : roomAt(now)
  setState({ section: shots[now].section, room, tone: isLight(rooms[room]) ? 'light' : 'dark' })
}
