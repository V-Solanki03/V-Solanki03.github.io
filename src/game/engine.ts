import { shuffle } from '@/lib/math'
import { pairs, singles, type Pair } from './records'

/** The rules of the game, with no drawing in them, so they can be tested. */
export type Card = { id: number; name: string; key: string; gone: boolean }

export type Game = {
  phase: 'idle' | 'playing' | 'over'
  wave: number
  cards: Card[]
  picked: number | null
  merged: number
  mistakes: number
  combo: number
  bestCombo: number
  score: number
  /** Milliseconds left. */
  left: number
}

export const PENALTY_MS = 3000
export const MAX_CARDS = 18

/** pairs, singles, and the hardest pair level allowed, for each wave. */
const waves = [
  { pairs: 3, singles: 1, level: 1 },
  { pairs: 4, singles: 2, level: 2 },
  { pairs: 5, singles: 3, level: 2 },
  { pairs: 6, singles: 3, level: 3 },
  { pairs: 7, singles: 4, level: 3 },
]

export const newGame = (): Game => ({
  phase: 'idle', wave: 0, cards: [], picked: null, merged: 0, mistakes: 0, combo: 0, bestCombo: 0, score: 0, left: 0,
})

export function deal(wave: number, rnd: () => number = Math.random): Card[] {
  const w = waves[Math.min(wave, waves.length - 1)]
  const chosen: Pair[] = shuffle(pairs.filter((p) => p.level <= w.level), rnd)
    // Later waves lean on the harder names.
    .sort((a, b) => (wave > 1 ? b.level - a.level : 0))
    .slice(0, w.pairs)
  const names = chosen.flatMap((p, i) => [{ name: p.a, key: `p${i}` }, { name: p.b, key: `p${i}` }])
  shuffle(singles, rnd).slice(0, w.singles).forEach((s, i) => names.push({ name: s, key: `s${i}` }))
  return shuffle(names, rnd).map((n, id) => ({ id, ...n, gone: false }))
}

export const start = (seconds: number, rnd?: () => number): Game => ({
  ...newGame(), phase: 'playing', left: seconds * 1000, cards: deal(0, rnd),
})

export type Outcome = 'none' | 'picked' | 'dropped' | 'merged' | 'wrong' | 'cleared'

export function pick(game: Game, id: number, rnd?: () => number): { game: Game; outcome: Outcome; pair?: [number, number] } {
  const card = game.cards[id]
  if (game.phase !== 'playing' || !card || card.gone) return { game, outcome: 'none' }
  if (game.picked === null) return { game: { ...game, picked: id }, outcome: 'picked' }
  if (game.picked === id) return { game: { ...game, picked: null }, outcome: 'dropped' }

  const first = game.cards[game.picked]
  if (first.key !== card.key) {
    const left = Math.max(0, game.left - PENALTY_MS)
    return {
      game: { ...game, picked: null, combo: 0, mistakes: game.mistakes + 1, left, phase: left === 0 ? 'over' : 'playing' },
      outcome: 'wrong',
      pair: [first.id, id],
    }
  }
  const combo = game.combo + 1
  const cards = game.cards.map((c) => (c.key === card.key ? { ...c, gone: true } : c))
  const next: Game = {
    ...game, cards, picked: null, combo, bestCombo: Math.max(combo, game.bestCombo),
    merged: game.merged + 1, score: game.score + 100 + (combo - 1) * 25,
  }
  const pairsLeft = cards.some((c) => !c.gone && c.key[0] === 'p')
  if (pairsLeft) return { game: next, outcome: 'merged', pair: [first.id, id] }
  return {
    game: { ...next, wave: game.wave + 1, score: next.score + 200, cards: deal(game.wave + 1, rnd) },
    outcome: 'cleared',
    pair: [first.id, id],
  }
}

export function tick(game: Game, ms: number): Game {
  if (game.phase !== 'playing') return game
  const left = Math.max(0, game.left - ms)
  return { ...game, left, phase: left === 0 ? 'over' : 'playing' }
}

/** How long the real job would take at the player's pace. */
export function handPace(merged: number, seconds: number, records: number): string | null {
  if (merged <= 0) return null
  const hours = ((records / merged) * seconds) / 3600
  if (hours < 1) return `${Math.round(hours * 60)} minutes`
  if (hours < 10) return `${Math.round(hours * 10) / 10} hours`.replace(/^1 hours$/, '1 hour')
  return `${Math.round(hours)} hours`
}
