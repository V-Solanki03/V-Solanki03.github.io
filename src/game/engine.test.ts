import { describe, expect, it } from 'vitest'
import { seeded } from '@/lib/math'
import { deal, handPace, MAX_CARDS, PENALTY_MS, pick, start, tick } from './engine'
import { pairs, singles } from './records'

const twinOf = (cards: { key: string; id: number; gone: boolean }[], id: number) =>
  cards.find((c) => c.key === cards[id].key && c.id !== id)!

describe('dealing', () => {
  it('always deals whole pairs and never more cards than the scene can hold', () => {
    for (let wave = 0; wave < 8; wave++) {
      const cards = deal(wave, seeded(wave + 1))
      expect(cards.length).toBeLessThanOrEqual(MAX_CARDS)
      const byKey = Map.groupBy(cards, (c) => c.key)
      byKey.forEach((group, key) => expect(group.length).toBe(key[0] === 'p' ? 2 : 1))
      cards.forEach((c, i) => expect(c.id).toBe(i))
    }
  })
  it('has no repeated names, so every match has one right answer', () => {
    const all = [...pairs.flatMap((p) => [p.a, p.b]), ...singles]
    expect(new Set(all).size).toBe(all.length)
  })
})

describe('playing', () => {
  it('merges a pair, scores it and builds a combo', () => {
    let g = start(60, seeded(3))
    const a = g.cards.find((c) => c.key[0] === 'p')!
    g = pick(g, a.id).game
    const r = pick(g, twinOf(g.cards, a.id).id)
    expect(r.outcome).toBe('merged')
    expect(r.game).toMatchObject({ merged: 1, combo: 1, score: 100, picked: null })
    expect(r.game.cards[a.id].gone).toBe(true)
  })
  it('takes time off for a wrong match and resets the combo', () => {
    let g = { ...start(60, seeded(4)), combo: 3 }
    const other = g.cards.find((c) => c.key !== g.cards[0].key)!
    g = pick(g, 0).game as typeof g
    const r = pick(g, other.id)
    expect(r.outcome).toBe('wrong')
    expect(r.game).toMatchObject({ combo: 0, mistakes: 1, left: 60_000 - PENALTY_MS })
  })
  it('lets you put a record back down', () => {
    const g = pick(start(60, seeded(5)), 2).game
    expect(pick(g, 2)).toMatchObject({ outcome: 'dropped', game: { picked: null } })
  })
  it('deals the next wave once every pair is merged', () => {
    let g = start(60, seeded(6))
    let outcome = ''
    for (let guard = 0; guard < 10 && outcome !== 'cleared'; guard++) {
      const a = g.cards.find((c) => !c.gone && c.key[0] === 'p')!
      const b = twinOf(g.cards, a.id)
      g = pick(g, a.id).game
      const r = pick(g, b.id, seeded(9))
      g = r.game
      outcome = r.outcome
    }
    expect(outcome).toBe('cleared')
    expect(g.wave).toBe(1)
    expect(g.cards.every((c) => !c.gone)).toBe(true)
  })
  it('ends when time runs out and ignores late clicks', () => {
    const g = tick(start(1, seeded(7)), 1500)
    expect(g).toMatchObject({ phase: 'over', left: 0 })
    expect(pick(g, 0).outcome).toBe('none')
  })
})

it('works out the by-hand comparison', () => {
  expect(handPace(0, 60, 10000)).toBeNull()
  expect(handPace(13, 60, 10000)).toBe('13 hours')
  expect(handPace(130, 60, 10000)).toBe('1.3 hours')
})
