import { describe, expect, it } from 'vitest'
import { projects, skillGroups } from '@/content'
import { examples, run, tables } from './sql'

const ok = (q: string) => {
  const r = run(q)
  if ('error' in r) throw new Error(`${q}: ${r.error}`)
  return r
}
const err = (q: string) => {
  const r = run(q)
  if (!('error' in r)) throw new Error(`${q} should have failed`)
  return r.error
}

describe('query prompt', () => {
  it('runs every example it offers and finds something', () => {
    examples.forEach((q) => expect(ok(q).rows.length, q).toBeGreaterThan(0))
  })
  it('selects, filters, sorts and limits', () => {
    expect(ok('SELECT * FROM projects;').rows).toHaveLength(projects.length)
    expect(ok("select name from projects where tech like '%python%'").rows.length).toBe(projects.filter((p) => p.tech.includes('Python')).length)
    const top = ok('select value from results order by value desc limit 2').rows.map((r) => r.value)
    expect(top).toEqual([7000, 6000])
    expect(ok('select metric from results where unit = "percent" and value > 35').rows).toHaveLength(2)
  })
  it('counts', () => {
    expect(ok('select count(*) from skills').rows[0].count).toBe(skillGroups.flatMap((g) => g.skills).length)
  })
  it('explains mistakes in plain words', () => {
    expect(err('select * from salary')).toContain('no table called “salary”')
    expect(err('select age from varun')).toContain('no column “age”')
    expect(err('drop table projects')).toContain('Read-only')
    expect(err('')).toContain('Type a query')
    expect(err('hello')).toContain('SELECT')
    expect(err('select * from constructor')).toContain('no table')
    expect(err('select * from skills limit')).toContain('number')
  })
  it('does not treat pattern characters as code', () => {
    expect(ok('select * from skills where skill like "(.*"').rows).toHaveLength(0)
  })
})

describe('content', () => {
  it('only tags projects with skills that are on the resume list', () => {
    const known = new Set(skillGroups.flatMap((g) => g.skills))
    projects.forEach((p) => p.skills.forEach((s) => expect(known.has(s), `${p.id}: ${s}`).toBe(true)))
  })
  it('gives every project a picture and every table some rows', () => {
    projects.forEach((p) => expect(Boolean(p.images?.length) || Boolean(p.drawing), p.id).toBe(true))
    Object.entries(tables).forEach(([n, rows]) => expect(rows.length, n).toBeGreaterThan(0))
  })
})
