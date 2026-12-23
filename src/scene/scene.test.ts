import { describe, expect, it } from 'vitest'
import { projects } from '@/content'
import { Field, specFor } from './field'
import { levelsFor, Pace } from './pace'
import { contrast, galleryRow, isLight, luminance, paletteData, PALETTE_W, rooms, rowOf } from './rooms'

describe('colours', () => {
  it('has a room for every project, and no two rooms with one name', () => {
    const rows = projects.map((_, i) => galleryRow(i))
    expect(new Set(rows).size).toBe(Math.min(projects.length, 8))
    expect(galleryRow(8)).toBe(rowOf('p0'))
    expect(new Set(rooms.map((r) => r.id)).size).toBe(rooms.length)
  })
  it('keeps text readable on the floor and the sky of every room', () => {
    for (const r of rooms) {
      // Low bars are what text sits on. Tall ones are kept clear of it.
      for (const ground of [r.sky, r.ramp[0]]) {
        expect(contrast(r.ink, ground), `${r.id} text on ${ground}`).toBeGreaterThanOrEqual(4.5)
        expect(contrast(r.dim, ground), `${r.id} small text on ${ground}`).toBeGreaterThanOrEqual(4.5)
      }
      expect(contrast(r.keyInk, r.key), `${r.id} button`).toBeGreaterThanOrEqual(4.5)
    }
  })
  it('never uses pure black for shadows', () => {
    rooms.forEach((r) => expect(luminance(r.deep), r.id).toBeGreaterThan(0))
  })
  it('knows light rooms from dark ones', () => {
    const light = rooms.filter(isLight).map((r) => r.id)
    expect(light).toEqual(['ask', 'skills', 'results', 'play', 'contact'])
  })
  it('packs one row of pixels for each room', () => {
    expect(paletteData()).toHaveLength(PALETTE_W * rooms.length * 4)
  })
})

describe('the pace', () => {
  /** Runs a machine for a while. It says how long a frame takes at each level. */
  const run = (cost: (l: { dpr: number; detail: number }) => number, seconds = 40) => {
    const p = new Pace(levelsFor(1.5, 2))
    let slow = false
    for (let t = 0; t < seconds && !slow; ) {
      const dt = cost(p.levels[p.at])
      t += dt
      slow = p.frame(dt) === 'too slow'
    }
    return { at: p.at, slow, last: p.levels.length - 1 }
  }
  it('leaves a fast machine alone', () => {
    expect(run(() => 1 / 60).at).toBe(0)
  })
  it('steps down only as far as a slower machine needs', () => {
    const r = run((l) => 0.004 + 0.011 * l.dpr * l.dpr + 0.002 * l.detail)
    expect(r.at).toBeGreaterThan(0)
    expect(r.at).toBeLessThan(r.last)
  })
  it('goes back to full quality when the screen itself is capped at 30', () => {
    expect(run(() => 1 / 30)).toMatchObject({ at: 0, slow: false })
  })
  it('keeps the lightest level when that helps, even if it is not enough', () => {
    const r = run((l) => 0.026 + 0.014 * l.dpr * l.dpr)
    expect(r).toMatchObject({ at: r.last, slow: false })
  })
  it('gives up on 3D only where it crawls', () => {
    expect(run(() => 0.2).slow).toBe(true)
  })
  it('has no step that changes nothing', () => {
    for (const [dpr, detail] of [[1.75, 2], [1.5, 1], [1, 2], [1, 0]]) {
      const l = levelsFor(dpr, detail)
      for (let i = 1; i < l.length; i++) expect(l[i].dpr < l[i - 1].dpr || l[i].detail < l[i - 1].detail).toBe(true)
    }
  })
})

describe('the field', () => {
  const run = (f: Field, seconds: number, fps = 60) => {
    for (let i = 0; i < seconds * fps; i++) f.step(1 / fps)
  }
  it('uses about as many bars as it is allowed, on any screen shape', () => {
    for (const aspect of [0.46, 0.75, 1, 1.6, 2.4]) {
      const s = specFor(aspect, 12000)
      expect(Math.abs((s.cols * s.rows) / 12000 - 1), `${aspect}`).toBeLessThan(0.03)
      expect(s.w).toBeGreaterThan(s.vw)
      expect(s.h).toBeGreaterThan(s.vh)
      expect(s.tall).toBe(aspect < 1)
    }
  })
  it('brings every bar to its goal and keeps it there', () => {
    const f = new Field(specFor(1.6, 2400))
    f.goal.forEach((_, i) => (f.goal[i] = i % 7 === 0 ? 2 : 0))
    run(f, 3)
    f.goal.forEach((g, i) => expect(Math.abs(f.z[i] - g)).toBeLessThan(0.02))
  })
  it('stays steady when frames are slow', () => {
    const f = new Field(specFor(1.6, 2400))
    f.goal.fill(1)
    f.goal[1200] = 4
    run(f, 6, 12)
    f.z.forEach((z) => expect(Number.isFinite(z) && z > -0.5 && z < 6).toBe(true))
    expect(f.z[1200]).toBeGreaterThan(f.z[1210])
  })
  it('spreads a push to the bars around it', () => {
    const f = new Field(specFor(1.6, 2400))
    const { cols, rows } = f.spec
    const mid = Math.floor(rows / 2) * cols + Math.floor(cols / 2)
    f.v[mid] = 20
    run(f, 0.15)
    expect(Math.abs(f.z[mid + 3])).toBeGreaterThan(0.001)
  })
  it('puts what stands behind a tall bar in shadow', () => {
    const f = new Field(specFor(1.6, 2400))
    const { cols, rows } = f.spec
    const mid = Math.floor(rows / 2) * cols + Math.floor(cols / 2)
    f.z[mid] = 4
    // Light from the right, so the shadow falls to the left.
    f.light(1, 0, 0.6)
    expect(f.shade[mid - 2]).toBeGreaterThan(0.5)
    expect(f.shade[mid + 2]).toBeLessThan(0.1)
  })
})
