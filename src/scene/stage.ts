/**
 * Per-frame state shared by the page and the scene. Plain mutable data: the
 * page writes intentions, the render loop reads and eases them.
 */
export const MAX_NODES = 18

/** A wave that starts at a point and runs outwards. */
export type Ring = { x: number; y: number; r: number; power: number; speed: number; reach: number }

/** The visit, as a coarse picture of where the pointer has been. */
export const TRACE_W = 48
export const TRACE_H = 30

export const stage = {
  /** Continuous position along the list of stations (see director.ts). */
  t: 0,
  targetT: 0,
  /** Set when a link lands in the middle of the page, so the scene starts there too. */
  jump: false,
  /** Progress through the current station's section, by station id. */
  local: {} as Record<string, number>,

  /** Opening: how far the camera has pulled back, and how far the name has spread. */
  gate: 0,
  reveal: 0,
  /** The first bar: 1 standing, below 0 pressed in. */
  key: 1,

  pointer: { x: 0, y: 0, active: 0, down: false },
  /** The same pointer on the field, in world units. */
  at: { x: 0, y: 0, on: 0 },
  velocity: 0,

  /** Which version of a shape is up. */
  question: 0,
  project: 0,
  result: 0,
  group: -1,
  skill: '',

  /** Skills: the turntable, in radians. */
  turn: 0,
  turnSpeed: 0,

  /** Game: raised pads under the cards. w is 0 flat, 1 normal, 2 picked. */
  nodes: Array.from({ length: MAX_NODES }, () => ({ pos: { x: 0, y: 0 }, w: 0, half: [2, 0.6] as [number, number] })),

  /** Game: 1 while a text panel is showing, 0 during play. */
  panel: 1,

  /** True while a page covers the whole screen, so nothing needs drawing. */
  covered: false,

  /** Text written on the field, and how far it has spread. */
  word: '',
  wordOn: 0,
  wordUntil: 0,

  rings: [] as Ring[],

  /** Heat vision, the reward for finding every outlier. 0 to 1. */
  heat: 0,
  heatTarget: 0,

  trace: new Float32Array(TRACE_W * TRACE_H),
}

/** Sends a wave across the field. */
export function ripple(x: number, y: number, power = 1, reach = 26, speed = 24) {
  if (stage.rings.length > 5) stage.rings.shift()
  stage.rings.push({ x, y, r: 0, power, speed, reach })
}

type Bridge = {
  /** Renders a frame and hands back a picture of it. */
  capture: (() => string | null) | null
  /** Plays the bar behind a point of the screen, given like stage.pointer. `struck` is a press, not a brush. */
  play: ((x: number, y: number, struck?: boolean) => void) | null
}
/** Set by whichever scene is running. */
export const bridge: Bridge = { capture: null, play: null }
