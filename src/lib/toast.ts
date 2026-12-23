import { useSyncExternalStore } from 'react'

let current = { id: 0, text: '' }
const listeners = new Set<() => void>()
let timer = 0

export function toast(text: string, ms = 4600) {
  current = { id: current.id + 1, text }
  listeners.forEach((l) => l())
  window.clearTimeout(timer)
  timer = window.setTimeout(() => {
    current = { id: current.id, text: '' }
    listeners.forEach((l) => l())
  }, ms)
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}
export const useToast = () => useSyncExternalStore(subscribe, () => current, () => current)
