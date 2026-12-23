import { useSyncExternalStore } from 'react'
import type { SectionId } from '@/config/site'
import { tier } from './device'

/**
 * React-facing state. Anything that changes every frame lives in
 * scene/stage.ts instead, so React never re-renders during animation.
 */
export type AppState = {
  /** closed: opening screen. opening: the name is rising. open: site is live. */
  gate: 'closed' | 'opening' | 'open'
  sceneReady: boolean
  section: SectionId
  /** Whether the background behind the interface is currently light. */
  tone: 'dark' | 'light'
  /** Which colour room the page is in, as a row in scene/rooms.ts. */
  room: number
  project: string | null
  /** True when the scene runs on the 2D canvas instead of WebGL. */
  flat: boolean
  prompt: boolean
  outliers: string[]
  /** Heat vision, unlocked by finding every outlier. */
  heat: boolean
  /** A picture of the visit, while it is being shown. */
  keepsake: string | null
}

let state: AppState = {
  gate: 'closed',
  sceneReady: false,
  section: 'home',
  tone: 'dark',
  room: 0,
  project: null,
  flat: tier === 'off',
  prompt: false,
  outliers: [],
  heat: false,
  keepsake: null,
}

const listeners = new Set<() => void>()

export const getState = () => state

export function setState(patch: Partial<AppState>) {
  let changed = false
  for (const key in patch) {
    if (!Object.is(state[key as keyof AppState], patch[key as keyof AppState])) changed = true
  }
  if (!changed) return
  state = { ...state, ...patch }
  listeners.forEach((l) => l())
}

export const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}

export function useApp<T>(select: (s: AppState) => T): T {
  return useSyncExternalStore(
    subscribe,
    () => select(state),
    () => select(state),
  )
}
