import { certifications, journey, profile, projects, results, skillGroups } from '@/content'

/**
 * A very small SQL engine over the site's own content. It understands
 *   select <columns | * | count(*)> from <table>
 *   [where <column> <= | != | > | < | like> <value> [and ...]]
 *   [order by <column> [asc|desc]] [limit <n>]
 */
export type Value = string | number
export type Row = Record<string, Value>
export type Result = { columns: string[]; rows: Row[] } | { error: string }

export const tables: Record<string, Row[]> = {
  varun: [{ name: `${profile.firstName} ${profile.lastName}`, role: profile.role, location: profile.location, languages: profile.languages.join(', '), email: profile.email }],
  projects: projects.map((p) => ({ name: p.name, summary: p.summary, tech: p.tech.join(', '), github: p.github ?? 'not public' })),
  skills: skillGroups.flatMap((g) => g.skills.map((skill) => ({ skill, category: g.name, projects: projects.filter((p) => p.skills.includes(skill)).length }))),
  journey: [...journey].reverse().map((m) => ({ place: m.place, role: m.role, dates: m.when, location: m.where ?? '' })),
  results: results.map((r) => ({ metric: r.label, value: r.value, unit: r.suffix === '%' ? 'percent' : 'records', source: r.source })),
  certifications: certifications.map((c) => ({ name: c.name, issuer: c.issuer, year: c.year })),
}

export const examples = [
  'select * from varun',
  'select skill from skills where category like "%AI%"',
  'select name, tech from projects where tech like "%Python%"',
  'select metric, value from results order by value desc limit 3',
]

type Token = { t: 'word' | 'str' | 'num' | 'op'; v: string }

function lex(src: string): Token[] {
  const out: Token[] = []
  const re = /\s*(?:"([^"]*)"|'([^']*)'|(-?\d+(?:\.\d+)?)|([A-Za-z_][\w]*)|(<=|>=|<>|!=|[=<>*,();]))/y
  let at = 0
  const s = src.trimEnd()
  while (at < s.length) {
    re.lastIndex = at
    const m = re.exec(s)
    if (!m) throw new Error(`I cannot read “${s.slice(at).trim().slice(0, 16)}”.`)
    at = re.lastIndex
    if (m[1] !== undefined || m[2] !== undefined) out.push({ t: 'str', v: m[1] ?? m[2] })
    else if (m[3] !== undefined) out.push({ t: 'num', v: m[3] })
    else if (m[4] !== undefined) out.push({ t: 'word', v: m[4] })
    else out.push({ t: 'op', v: m[5] })
  }
  return out
}

const like = (value: string, pattern: string) => {
  const body = pattern.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*').replace(/_/g, '.')
  return new RegExp(`^${body}$`, 's').test(value.toLowerCase())
}

function compare(a: Value, op: string, b: Value): boolean {
  if (op === 'like') return like(String(a), String(b))
  const both = typeof a === 'number' && typeof b === 'number'
  const x = both ? a : String(a).toLowerCase()
  const y = both ? b : String(b).toLowerCase()
  switch (op) {
    case '=': return x === y
    case '!=': case '<>': return x !== y
    case '>': return x > y
    case '<': return x < y
    case '>=': return x >= y
    default: return x <= y
  }
}

export function run(src: string): Result {
  try {
    const toks = lex(src).filter((t) => t.v !== ';' || t.t === 'str')
    let i = 0
    const peek = () => toks[i]
    const isWord = (w: string) => peek()?.t === 'word' && peek().v.toLowerCase() === w
    const take = (w: string, hint: string) => {
      if (!isWord(w)) throw new Error(hint)
      i++
    }
    if (!toks.length) throw new Error('Type a query, or pick an example.')
    if (/^(drop|delete|update|insert|alter|truncate)$/i.test(toks[0].v)) throw new Error('Read-only access. Nice try, though.')
    take('select', 'Queries start with SELECT. Try: select * from projects')

    const cols: string[] = []
    let all = false
    let count = false
    if (peek()?.v === '*') { all = true; i++ }
    else if (isWord('count') && toks[i + 1]?.v === '(') {
      i += 2
      while (peek() && peek().v !== ')') i++
      i++
      count = true
    } else {
      for (;;) {
        const t = peek()
        if (t?.t !== 'word' || t.v.toLowerCase() === 'from') throw new Error('Name the columns you want, or use * for all of them.')
        cols.push(t.v.toLowerCase())
        i++
        if (peek()?.v !== ',') break
        i++
      }
    }
    take('from', 'Tell me which table with FROM. Try: select * from skills')
    const name = peek()?.v.toLowerCase()
    const known = Object.keys(tables).join(', ')
    if (!name || !Object.hasOwn(tables, name)) throw new Error(`There is no table called “${name ?? ''}”. I have: ${known}.`)
    i++
    let rows = tables[name]
    const have = Object.keys(rows[0])
    const column = (c: string | undefined) => {
      const k = c?.toLowerCase() ?? ''
      if (!have.includes(k)) throw new Error(`${name} has no column “${k}”. It has: ${have.join(', ')}.`)
      return k
    }
    cols.forEach(column)

    if (isWord('where')) {
      do {
        i++
        const c = column(peek()?.v)
        i++
        let not = false
        if (isWord('not')) { not = true; i++ }
        const op = peek()?.v.toLowerCase()
        if (!op || !['=', '!=', '<>', '>', '<', '>=', '<=', 'like'].includes(op)) throw new Error('WHERE needs a comparison, such as = or LIKE.')
        i++
        const val = peek()
        if (!val || val.t === 'op') throw new Error('WHERE needs a value to compare with.')
        i++
        const v: Value = val.t === 'num' ? Number(val.v) : val.v
        rows = rows.filter((r) => compare(r[c], op, v) !== not)
      } while (isWord('and'))
    }
    if (isWord('order')) {
      i++
      take('by', 'ORDER needs BY and a column.')
      const c = column(peek()?.v)
      i++
      let dir = 1
      if (isWord('desc')) { dir = -1; i++ } else if (isWord('asc')) i++
      rows = [...rows].sort((a, b) => (typeof a[c] === 'number' ? (a[c] as number) - (b[c] as number) : String(a[c]).localeCompare(String(b[c]))) * dir)
    }
    if (count) rows = [{ count: rows.length }]
    if (isWord('limit')) {
      i++
      if (peek()?.t !== 'num') throw new Error('LIMIT needs a number.')
      rows = rows.slice(0, Math.max(0, Number(peek().v)))
      i++
    }
    if (peek()) throw new Error(`I did not expect “${peek().v}” there.`)
    return { columns: count ? ['count'] : all ? have : cols, rows }
  } catch (e) {
    return { error: e instanceof Error ? e.message : 'That query did not work.' }
  }
}
